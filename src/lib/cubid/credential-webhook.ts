import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { asRecord, readCredentialStatus } from "./credential-status";

export type CredentialEvent = {
  eventId: string;
  dappId: string;
  dappUserUuid: string;
  credentialType: "email" | "phone" | "evm";
  status: "greylisted" | "blacklisted";
  origin: "this_request" | "pre_existing";
  createdAt: string;
  mergeUrl: string | null;
};

const maxBodyBytes = 64 * 1024;
const maxSkewMs = 5 * 60 * 1000;

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks);
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

export async function handleCredentialWebhook(request: Request, options: {
  secret: string;
  dappId: string;
  record: (event: CredentialEvent) => Promise<void>;
}) {
  const eventId = request.headers.get("x-cubid-event-id") ?? "";
  const timestamp = request.headers.get("x-cubid-timestamp") ?? "";
  const version = request.headers.get("x-cubid-signature-version");
  const signature = request.headers.get("x-cubid-signature") ?? "";
  const signedAt = Date.parse(timestamp);
  const json = (status: number, result: string) =>
    Response.json({ result }, { status, headers: { "Cache-Control": "no-store" } });
  if (!/^[A-Za-z0-9_-]{1,128}$/u.test(eventId) || version !== "v1" ||
      !/^v1=[0-9a-f]{64}$/u.test(signature) || !Number.isFinite(signedAt) ||
      Math.abs(Date.now() - signedAt) > maxSkewMs) {
    return json(401, "invalid_signature");
  }
  let raw: Buffer | null;
  try { raw = await readBody(request); } catch { return json(400, "invalid_body"); }
  if (!raw) return json(413, "body_too_large");
  const expected = createHmac("sha256", options.secret)
    .update(`${eventId}.${timestamp}.`).update(raw).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature.slice(3), "hex"))) {
    return json(401, "invalid_signature");
  }

  let payload: Record<string, unknown> | null;
  try { payload = asRecord(JSON.parse(raw.toString("utf8"))); } catch { payload = null; }
  if (!payload || payload.eventId !== eventId || payload.apiVersion !== "v3" ||
      asRecord(payload.dapp)?.id !== options.dappId || typeof payload.eventType !== "string") {
    return json(400, "invalid_event");
  }
  if (payload.eventType !== "credential.status_changed") {
    console.info("Cubid webhook: ignored unsupported event type");
    return json(200, "ignored");
  }

  const dappUserUuid = asRecord(payload.subject)?.dappUserUuid;
  const data = asRecord(payload.data);
  const credentialType = data?.credentialType;
  const status = readCredentialStatus(data);
  const createdAt = typeof payload.createdAt === "string" ? Date.parse(payload.createdAt) : NaN;
  if (typeof dappUserUuid !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(dappUserUuid) ||
      (credentialType !== "email" && credentialType !== "phone" && credentialType !== "evm") ||
      !status || status.status === "clean" || !status.origin || !Number.isFinite(createdAt)) {
    return json(400, "invalid_credential_event");
  }
  try {
    await options.record({
      eventId, dappId: options.dappId, dappUserUuid, credentialType,
      status: status.status, origin: status.origin, createdAt: new Date(createdAt).toISOString(),
      mergeUrl: status.merge.url,
    });
  } catch {
    return json(503, "storage_unavailable");
  }
  return json(200, "accepted");
}
