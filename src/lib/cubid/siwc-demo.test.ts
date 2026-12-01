import { describe, expect, it } from "vitest";
import { NextRequest, NextResponse } from "next/server";

import {
  assertSiwcDiscoveryIssuer,
  buildSessionSummary,
  normalizeReturnTo,
  redactSiwcDemoValue,
  resolveLocalReturnTo,
  sanitizeSiwcDemoSession,
  traceEntry,
  setSessionCookie,
  readSessionCookie,
  readTransactionCookie,
} from "./siwc-demo";

describe("SIWC demo safety helpers", () => {
  it("authenticates cookie contents and prevents cookie purpose substitution", () => {
    const response = NextResponse.json({});
    setSessionCookie(response, new NextRequest("http://localhost:3000"), {
      authenticatedAt: new Date().toISOString(),
      claims: null,
      clientId: "starter",
      expiresAt: Date.now() + 60000,
      issuer: "https://id.cubid.me",
      scope: ["openid"],
      subject: "pairwise-subject",
      userInfo: null,
    });
    const value = response.cookies.get("cubid_siwc_demo_session")!.value;
    const requestWith = (cookie: string) =>
      new NextRequest("http://localhost:3000", { headers: { cookie } });
    expect(
      readSessionCookie(requestWith(`cubid_siwc_demo_session=${value}`))
        ?.subject,
    ).toBe("pairwise-subject");
    const changed = `${value.slice(0, 30)}${value[30] === "a" ? "b" : "a"}${value.slice(31)}`;
    expect(
      readSessionCookie(requestWith(`cubid_siwc_demo_session=${changed}`)),
    ).toBeNull();
    expect(
      readSessionCookie(
        requestWith(
          `cubid_siwc_demo_session=${Buffer.from(JSON.stringify({ authenticated: true })).toString("base64url")}`,
        ),
      ),
    ).toBeNull();
    expect(value).not.toContain("pairwise-subject");
    expect(
      readTransactionCookie(requestWith(`cubid_siwc_txn=${value}`)),
    ).toBeNull();
  });

  it("does not report expired token sessions as signed in", () => {
    expect(
      buildSessionSummary({
        authenticatedAt: new Date().toISOString(),
        claims: null,
        clientId: "starter",
        expiresAt: Date.now() - 1,
        issuer: "https://id.cubid.me",
        scope: ["openid"],
        subject: "expired",
        userInfo: null,
      }).authenticated,
    ).toBe(false);
  });
  it("accepts the configured discovery issuer and rejects a mismatch", () => {
    expect(() =>
      assertSiwcDiscoveryIssuer("https://id.cubid.me", "https://id.cubid.me/"),
    ).not.toThrow();
    expect(() =>
      assertSiwcDiscoveryIssuer(
        "https://id.cubid.me",
        "https://staging-id.cubid.me",
      ),
    ).toThrowError(/did not match/u);
  });

  it("keeps return paths local to the starter", () => {
    expect(normalizeReturnTo("/docs?tab=siwc")).toBe("/docs?tab=siwc");
    expect(normalizeReturnTo("https://attacker.example/path")).toBe("/");
    expect(normalizeReturnTo("//attacker.example/path")).toBe("/");
  });

  it.each([
    "/\\evil.example/proof",
    "/\\\\evil.example/proof",
    "/%5Cevil.example/proof",
    "/%5C%5Cevil.example/proof",
    "/%255Cevil.example/proof",
    "/%2F%2Fevil.example/proof",
  ])("rejects authority-like encoded and decoded return path %s", (value) => {
    expect(normalizeReturnTo(value)).toBe("/");
    expect(resolveLocalReturnTo(value, "http://localhost:3000").origin).toBe(
      "http://localhost:3000",
    );
  });

  it("preserves a safe local path, query, and fragment", () => {
    const resolved = resolveLocalReturnTo(
      "/docs/siwc?tab=callback&next=%2Faccount#trace",
      "http://localhost:3000",
    );

    expect(resolved.href).toBe(
      "http://localhost:3000/docs/siwc?tab=callback&next=%2Faccount#trace",
    );
  });

  it("redacts secrets and PII recursively without hiding protocol facts", () => {
    const safe = redactSiwcDemoValue({
      accessToken: "access-secret",
      claims: {
        email: "person@example.com",
        nonce: "nonce-secret",
        sub: "pairwise-subject",
      },
      codePresent: true,
      nested: [{ refresh_token: "refresh-secret" }],
    });

    expect(safe).toEqual({
      accessToken: "[redacted]",
      claims: {
        email: "[redacted]",
        nonce: "[redacted]",
        sub: "pairwise-subject",
      },
      codePresent: true,
      nested: [{ refresh_token: "[redacted]" }],
    });
    expect(JSON.stringify(safe)).not.toContain("secret");
    expect(JSON.stringify(safe)).not.toContain("person@example.com");
  });

  it("redacts trace entries and browser session summaries", () => {
    const trace = traceEntry("token", "Token exchange", {
      request: { code: "raw-code", codeVerifier: "raw-verifier" },
      response: { accessToken: "raw-token", tokenType: "Bearer" },
    });
    const summary = buildSessionSummary(
      {
        authenticatedAt: "2026-07-20T00:00:00.000Z",
        claims: {
          email: "person@example.com",
          nonce: "raw-nonce",
          sub: "pairwise-subject",
        },
        clientId: "starter",
        expiresAt: 1_900_000_000_000,
        issuer: "https://id.cubid.me",
        scope: ["openid", "email"],
        subject: "pairwise-subject",
        userInfo: {
          email: "person@example.com",
          sub: "pairwise-subject",
        },
      },
      [trace],
    );
    const serialized = JSON.stringify(summary);

    expect(serialized).not.toContain("raw-code");
    expect(serialized).not.toContain("raw-verifier");
    expect(serialized).not.toContain("raw-token");
    expect(serialized).not.toContain("raw-nonce");
    expect(serialized).not.toContain("person@example.com");
    expect(serialized).toContain("pairwise-subject");
  });

  it("redacts PII and nonce before serializing the demo session cookie", () => {
    const safe = sanitizeSiwcDemoSession({
      authenticatedAt: "2026-07-20T00:00:00.000Z",
      claims: {
        email: "person@example.com",
        name: "Private Person",
        nonce: "private-nonce",
        sub: "pairwise-subject",
      },
      clientId: "starter",
      expiresAt: 1_800_000_000,
      issuer: "https://id.cubid.me",
      scope: ["openid", "profile", "email"],
      subject: "pairwise-subject",
      userInfo: {
        email: "person@example.com",
        name: "Private Person",
        sub: "pairwise-subject",
      },
    });
    const recoverableCookiePayload = Buffer.from(
      Buffer.from(JSON.stringify(safe)).toString("base64url"),
      "base64url",
    ).toString("utf8");

    expect(recoverableCookiePayload).not.toContain("person@example.com");
    expect(recoverableCookiePayload).not.toContain("Private Person");
    expect(recoverableCookiePayload).not.toContain("private-nonce");
    expect(recoverableCookiePayload).toContain("pairwise-subject");
    expect(safe.claims?.email).toBe("[redacted]");
    expect(safe.userInfo?.email).toBe("[redacted]");
  });

  it("projects standard claims even when legacy traces contain arbitrary issuer extensions", () => {
    const safe = redactSiwcDemoValue({ response: {
      claims: { sub: "app-subject", sid: "private-session", jti: "private-token-id", internalUserId: "global-id" },
      userInfo: { sub: "app-subject", email: "private@example.test", providerData: { secret: "private" } },
    } });
    expect(safe).toEqual({ response: { claims: { sub: "app-subject" }, userInfo: { sub: "app-subject", email: "[redacted]" } } });
  });
});
