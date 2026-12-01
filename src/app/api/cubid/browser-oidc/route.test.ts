import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const origin = "https://starter.example";
const issuer = "https://id.example";
const discovery = { issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`,
  userinfo_endpoint: `${issuer}/userinfo`, jwks_uri: `${issuer}/jwks`, operationalSecrets: "private-config" };
const fetchMock = vi.fn();
function request(body: unknown, requestOrigin: string | null = origin) {
  return new NextRequest(`${origin}/api/cubid/browser-oidc`, { method: "POST",
    headers: { "content-type": "application/json", ...(requestOrigin ? { origin: requestOrigin } : {}) },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_CUBID_ISSUER_URL", issuer);
  vi.stubEnv("NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID", "browser-client");
  vi.stubEnv("NEXT_PUBLIC_CUBID_REDIRECT_URI", `${origin}/auth/callback`);
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset().mockImplementation(async () => Response.json(discovery));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("restricted public OIDC transport", () => {
  it.each([null, "https://attacker.example"])("rejects origin %s before any upstream call", async caller => {
    expect((await POST(request({}, caller))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("requires browser client configuration without using dapp credentials", async () => {
    vi.stubEnv("NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID", "");
    vi.stubEnv("CUBID_API_KEY", "server-secret-never-forwarded");
    expect((await POST(request({}))).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each(["http://127.0.0.1/private", `${issuer}/api/admin`, `${issuer}/register`, "https://attacker.example/token"])(
    "rejects non-public/unconfigured target %s", async url => {
      expect((await POST(request({ url, method: "GET" }))).status).toBe(400);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock.mock.calls[0][0]).toBe(`${issuer}/.well-known/openid-configuration`);
    });
  it("returns allowlisted discovery only and never forwards cookies or arbitrary headers", async () => {
    const response = await POST(request({ url: `${issuer}/.well-known/openid-configuration`, method: "GET" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).not.toHaveProperty("operationalSecrets");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "error" });
  });
  it.each([
    { grant_type: "refresh_token" }, { client_id: "other-client" },
    { redirect_uri: "https://attacker.example/callback" }, { client_secret: "not-allowed" },
    { code_verifier: "short" },
  ])("rejects an unsupported code exchange: %j", async change => {
    const form = new URLSearchParams({ grant_type: "authorization_code", client_id: "browser-client",
      redirect_uri: `${origin}/auth/callback`, code: "one-use-code", code_verifier: "a".repeat(64) });
    for (const [key, value] of Object.entries(change)) if (typeof value === "string") form.set(key, value);
    expect((await POST(request({ url: `${issuer}/token`, method: "POST", body: form.toString() }))).status).toBe(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("relays only the public token response for the configured PKCE client", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(discovery)).mockResolvedValueOnce(Response.json({
      access_token: "test-access", id_token: "test-id", token_type: "Bearer", expires_in: 900,
      scope: "openid", refresh_token: "not-used", internalUser: "private", secret: "private",
    }));
    const form = new URLSearchParams({ grant_type: "authorization_code", client_id: "browser-client",
      redirect_uri: `${origin}/auth/callback`, code: "one-use-code", code_verifier: "a".repeat(64) });
    const response = await POST(request({ url: `${issuer}/token`, method: "POST", body: form.toString() }));
    expect(await response.json()).toEqual({ access_token: "test-access", id_token: "test-id", token_type: "Bearer", expires_in: 900, scope: "openid" });
    expect(fetchMock.mock.calls[1][1].headers).not.toHaveProperty("cookie");
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ redirect: "error" });
  });
  it("removes private JWK fields", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(discovery)).mockResolvedValueOnce(Response.json({
      keys: [{ kid: "public-key", kty: "RSA", n: "public-modulus", e: "AQAB", d: "private", p: "private", k: "private" }],
    }));
    const response = await POST(request({ url: `${issuer}/jwks`, method: "GET" }));
    expect(await response.json()).toEqual({ keys: [{ kid: "public-key", kty: "RSA", n: "public-modulus", e: "AQAB" }] });
  });
  it("requires an explicit bearer token for UserInfo and filters private extensions", async () => {
    expect((await POST(request({ url: `${issuer}/userinfo`, method: "GET" }))).status).toBe(401);
    fetchMock.mockResolvedValueOnce(Response.json(discovery)).mockResolvedValueOnce(Response.json({
      sub: "app-subject", email_verified: false, internalUserId: "private", blacklist: ["private"],
    }));
    const response = await POST(request({ url: `${issuer}/userinfo`, method: "GET", authorization: "Bearer test-token" }));
    expect(await response.json()).toEqual({ sub: "app-subject", email_verified: false });
  });
  it("limits bodies and rejects discovery-selected endpoints on another origin", async () => {
    expect((await POST(request({ data: "x".repeat(17000) }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(Response.json({ ...discovery, jwks_uri: "https://other.example/jwks" }));
    expect((await POST(request({ url: "https://other.example/jwks", method: "GET" }))).status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("does not expose upstream error details", async () => {
    fetchMock.mockResolvedValueOnce(Response.json(discovery)).mockResolvedValueOnce(Response.json({
      error: "invalid_token", error_description: "private upstream details", stack: "private", api_key: "private",
    }, { status: 401 }));
    const response = await POST(request({ url: `${issuer}/userinfo`, method: "GET", authorization: "Bearer test-token" }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "invalid_token" });
  });
});
