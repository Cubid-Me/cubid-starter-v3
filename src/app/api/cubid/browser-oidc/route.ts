import { NextRequest } from "next/server";
import { fetchCubidOidcDiscoveryDocument } from "@cubid/auth";
import { getPublicCubidConfig } from "@/lib/cubid/config";
import { assertSiwcDiscoveryIssuer, getSiwcRequestOrigin } from "@/lib/cubid/siwc-demo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const error = (code: string, status: number) => Response.json({ error: code }, { status, headers });
const pick = (record: Record<string, unknown>, keys: readonly string[]) =>
  Object.fromEntries(keys.filter(key => Object.hasOwn(record, key)).map(key => [key, record[key]]));

async function limitedJson(request: Request | Response, limit: number): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty_body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new Error("body_too_large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("invalid_body");
  return value as Record<string, unknown>;
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== getSiwcRequestOrigin(request)) return error("origin_mismatch", 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return error("invalid_request", 415);
  const config = getPublicCubidConfig(getSiwcRequestOrigin(request));
  if (!config.clientId) return error("browser_oidc_not_configured", 503);
  let input: Record<string, unknown>;
  try { input = await limitedJson(request, 16 * 1024); } catch { return error("invalid_request", 400); }
  if (Object.keys(input).some(key => !["url", "method", "body", "authorization"].includes(key)) ||
      typeof input.url !== "string" || !["GET", "POST"].includes(input.method as string) ||
      (input.body != null && typeof input.body !== "string") ||
      (input.authorization != null && typeof input.authorization !== "string")) return error("invalid_request", 400);

  try {
    const issuer = new URL(config.issuer);
    if (issuer.username || issuer.password || issuer.search || issuer.hash ||
        (issuer.protocol !== "https:" && !(issuer.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(issuer.hostname)))) return error("invalid_issuer", 503);
    const discoveryUrl = `${config.issuer.replace(/\/+$/u, "")}/.well-known/openid-configuration`;
    const discovery = await fetchCubidOidcDiscoveryDocument({
      issuer: config.issuer,
      fetch: async (url, init) => {
        const response = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(10000) });
        const payload = await limitedJson(response, 64 * 1024);
        return Response.json(payload, { status: response.status });
      },
    });
    assertSiwcDiscoveryIssuer(config.issuer, discovery.issuer);
    for (const value of [discovery.authorization_endpoint, discovery.token_endpoint,
      discovery.jwks_uri, discovery.userinfo_endpoint, discovery.end_session_endpoint]) {
      if (!value) continue;
      const url = new URL(value);
      if (url.origin !== issuer.origin || url.username || url.password || url.hash) return error("invalid_discovery", 502);
    }
    const endpoint = [
      ["discovery", discoveryUrl, "GET"],
      ["jwks", discovery.jwks_uri, "GET"],
      ["userinfo", discovery.userinfo_endpoint, "GET"],
      ["token", discovery.token_endpoint, "POST"],
    ].find(([, url, method]) => url === input.url && method === input.method);
    if (!endpoint) return error("unsupported_endpoint", 400);
    const target = new URL(input.url);
    if (target.origin !== issuer.origin || target.username || target.password || target.hash) return error("unsupported_endpoint", 400);
    const kind = endpoint[0];
    if (kind !== "userinfo" && input.authorization) return error("invalid_request", 400);
    if (kind !== "token" && input.body) return error("invalid_request", 400);
    const upstreamHeaders: Record<string, string> = { accept: "application/json" };
    if (kind === "userinfo") {
      if (typeof input.authorization !== "string" || !/^Bearer [!-~]{1,8192}$/u.test(input.authorization)) return error("invalid_token", 401);
      upstreamHeaders.authorization = input.authorization;
    }
    if (kind === "token") {
      if (typeof input.body !== "string") return error("invalid_request", 400);
      const form = new URLSearchParams(input.body);
      const keys = [...form.keys()];
      if (keys.length !== 5 || new Set(keys).size !== 5 ||
          keys.some(key => !["grant_type", "client_id", "redirect_uri", "code", "code_verifier"].includes(key)) ||
          form.get("grant_type") !== "authorization_code" || form.get("client_id") !== config.clientId ||
          form.get("redirect_uri") !== config.redirectUri || !form.get("code") ||
          !/^[A-Za-z0-9._~-]{43,128}$/u.test(form.get("code_verifier") ?? "")) return error("invalid_request", 400);
      upstreamHeaders["content-type"] = "application/x-www-form-urlencoded";
    }
    if (kind === "discovery") return Response.json(pick(discovery, [
      "issuer", "authorization_endpoint", "token_endpoint", "userinfo_endpoint", "jwks_uri", "end_session_endpoint",
      "response_types_supported", "subject_types_supported", "id_token_signing_alg_values_supported",
      "scopes_supported", "code_challenge_methods_supported", "token_endpoint_auth_methods_supported",
    ]), { headers });
    const upstream = await fetch(target, {
      method: input.method as string,
      headers: upstreamHeaders,
      body: kind === "token" ? input.body as string : undefined,
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    });
    const payload = await limitedJson(upstream, 128 * 1024);
    if (!upstream.ok) {
      const oauthErrors = ["invalid_request", "invalid_grant", "invalid_client", "invalid_token", "invalid_scope", "access_denied", "temporarily_unavailable"];
      return error(typeof payload.error === "string" && oauthErrors.includes(payload.error) ? payload.error : "upstream_error", upstream.status);
    }
    let result: Record<string, unknown>;
    if (kind === "token") result = pick(payload, ["access_token", "token_type", "expires_in", "id_token", "scope"]);
    else if (kind === "jwks") result = { keys: Array.isArray(payload.keys) ? payload.keys.map(key =>
      key && typeof key === "object" && !Array.isArray(key) ? pick(key, ["kty", "kid", "use", "alg", "n", "e", "crv", "x", "y", "x5c", "x5t", "x5t#S256"]) : {}) : [] };
    else result = pick(payload, ["sub", "name", "given_name", "family_name", "preferred_username", "picture", "email", "email_verified", "updated_at"]);
    return Response.json(result, { headers });
  } catch { return error("oidc_transport_unavailable", 502); }
}
