import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";

import { POST } from "@/app/api/cubid/server-demo/route";
import { mapReferenceAccount, referenceAccountId } from "./reference-account";
import { setSessionCookie } from "./siwc-demo";

const origin = "http://localhost:3000";
const subject = "fixture-subject";
const clientId = "fixture-client";

beforeEach(() => {
  vi.stubEnv("CUBID_API_KEY", "fixture-api-key");
  vi.stubEnv("CUBID_DAPP_ID", "42");
  vi.stubEnv("CUBID_DEMO_SUBJECT", subject);
  vi.stubEnv("CUBID_DEMO_EMAIL", "fixture@example.test");
  vi.stubEnv("CUBID_SIWC_CLIENT_ID", clientId);
  vi.stubEnv("CUBID_SIWC_ISSUER_URL", "");
  vi.stubEnv("NEXT_PUBLIC_CUBID_ISSUER_URL", "");
});
afterEach(() => vi.unstubAllEnvs());

async function followUp(issuer: string) {
  const app = await mapReferenceAccount({
    issuer, clientId, subject, claims: { sub: subject }, userInfo: null,
  });
  const response = NextResponse.json({});
  setSessionCookie(response, new NextRequest(origin), {
    app, issuer, clientId, subject, claims: null, userInfo: null,
    scope: ["openid"], expiresAt: Date.now() + 60000,
    authenticatedAt: new Date().toISOString(),
  });
  return POST(new NextRequest(`${origin}/api/cubid/server-demo`, {
    method: "POST",
    headers: {
      origin,
      cookie: response.cookies.getAll().map(c => `${c.name}=${c.value}`).join("; "),
    },
    // This operation exits before any upstream request until a user is resolved.
    body: JSON.stringify({ operation: "score" }),
  }));
}

describe("canonical issuer fixture binding", () => {
  it.each(["CUBID_SIWC_ISSUER_URL", "NEXT_PUBLIC_CUBID_ISSUER_URL"])(
    "accepts a trailing slash in %s after mapping the discovered issuer",
    async key => {
      vi.stubEnv(key, "https://id.cubid.me/");
      const response = await followUp("https://id.cubid.me");
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error: "resolve_user_first" });
    },
  );

  it("accepts the reverse slash difference and keeps account IDs stable", async () => {
    vi.stubEnv("CUBID_SIWC_ISSUER_URL", "https://id.cubid.me");
    const response = await followUp("https://id.cubid.me/");
    expect(response.status).toBe(409);
    expect(referenceAccountId("https://id.cubid.me/", clientId, subject))
      .toBe(referenceAccountId("https://id.cubid.me", clientId, subject));
  });

  it.each(["https://other-issuer.example", "https://id.cubid.me/other-tenant"])(
    "continues rejecting a different issuer: %s", async issuer => {
      vi.stubEnv("CUBID_SIWC_ISSUER_URL", "https://id.cubid.me/");
      const response = await followUp(issuer);
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ error: "fixture_not_allowed" });
      expect(referenceAccountId(issuer, clientId, subject))
        .not.toBe(referenceAccountId("https://id.cubid.me", clientId, subject));
    },
  );
});
