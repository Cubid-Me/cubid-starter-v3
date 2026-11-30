import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { readCredentialStatus } from "./credential-status";
import { handleCredentialWebhook } from "./credential-webhook";

const secret = "fixture-secret";
const event = {
  apiVersion: "v3",
  eventId: "wh_evt_fixture",
  eventType: "credential.status_changed",
  createdAt: "2026-11-08T09:00:00.000Z",
  dapp: { id: "42" },
  subject: { dappUserUuid: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
  data: { credentialType: "email", status: "greylisted", origin: "pre_existing" },
};

function request(value: object = event, options: { stale?: boolean; tamper?: boolean } = {}) {
  const body = JSON.stringify(value, null, 2);
  const timestamp = new Date(Date.now() - (options.stale ? 360000 : 0)).toISOString();
  const digest = createHmac("sha256", secret)
    .update(`${event.eventId}.${timestamp}.${body}`).digest("hex");
  return new Request("https://example.test/api/cubid/webhooks", {
    method: "POST",
    body: options.tamper ? body + " " : body,
    headers: {
      "x-cubid-event-id": event.eventId, "x-cubid-timestamp": timestamp,
      "x-cubid-signature-version": "v1", "x-cubid-signature": "v1=" + digest,
    },
  });
}

describe("credential status and webhook", () => {
  it("allows only trusted HTTPS merge handoffs and drops unrelated fields", () => {
    const status = { status: "greylisted", origin: "this_request", anotherAccount: "private" };
    expect(readCredentialStatus({ ...status, merge: { available: true, url: "https://login.cubid.me/merge" } }))
      .toEqual({ status: "greylisted", origin: "this_request", merge: { available: true, url: "https://login.cubid.me/merge" } });
    for (const url of ["javascript:alert(1)", "https://login.cubid.me.example.test/merge", "https://user@login.cubid.me/merge"]) {
      expect(readCredentialStatus({ ...status, merge: { available: true, url } })?.merge)
        .toEqual({ available: false, url: null });
    }
  });

  it("hands only the app-scoped status to the notification store", async () => {
    const record = vi.fn().mockResolvedValue(undefined);
    expect((await handleCredentialWebhook(request(), { secret, dappId: "42", record })).status).toBe(200);
    expect(record).toHaveBeenCalledWith({
      eventId: event.eventId, dappId: "42", dappUserUuid: event.subject.dappUserUuid,
      credentialType: "email", status: "greylisted", origin: "pre_existing",
      createdAt: event.createdAt, mergeUrl: null,
    });
  });

  it("rejects modified bytes, stale signatures and the wrong dapp before writing", async () => {
    const record = vi.fn();
    const opts = { secret, dappId: "42", record };
    expect((await handleCredentialWebhook(request(event, { tamper: true }), opts)).status).toBe(401);
    expect((await handleCredentialWebhook(request(event, { stale: true }), opts)).status).toBe(401);
    expect((await handleCredentialWebhook(request(), { ...opts, dappId: "43" })).status).toBe(400);
    expect(record).not.toHaveBeenCalled();
  });

  it("acknowledges other signed events without writing and lets storage failures retry", async () => {
    const record = vi.fn().mockRejectedValue(new Error("private storage details"));
    const opts = { secret, dappId: "42", record };
    expect((await handleCredentialWebhook(request({ ...event, eventType: "other" }), opts)).status).toBe(200);
    expect(record).not.toHaveBeenCalled();
    const failure = await handleCredentialWebhook(request(), opts);
    expect(failure.status).toBe(503);
    expect(await failure.json()).toEqual({ result: "storage_unavailable" });
  });
});
