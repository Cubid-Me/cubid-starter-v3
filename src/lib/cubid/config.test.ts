import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { cubidDefaults, getPublicCubidConfig } from "./config";
import { getCubidServerConfig } from "./server";
import { getSiwcDemoConfig } from "./siwc-demo";
import { POST } from "@/app/api/cubid/server-demo/route";

const configKeys = [
  "NEXT_PUBLIC_CUBID_ISSUER_URL", "NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL",
  "NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID", "NEXT_PUBLIC_CUBID_REDIRECT_URI",
  "NEXT_PUBLIC_CUBID_CLEARPASS_PAGE_ID", "CUBID_SIWC_ISSUER_URL",
  "CUBID_SIWC_CLIENT_ID", "CUBID_SIWC_REDIRECT_URI", "CUBID_SIWC_SCOPE",
  "CUBID_SIWC_COOKIE_SECRET", "CUBID_API_KEY", "CUBID_API_BASE_URL",
  "CUBID_DAPP_ID", "CUBID_DEMO_SUBJECT", "CUBID_DEMO_EMAIL",
];

beforeEach(() => {
  for (const key of configKeys) vi.stubEnv(key, "");
});
afterEach(() => vi.unstubAllEnvs());

describe("simplified Cubid configuration", () => {
  it("defaults only public service URLs, never app credentials", () => {
    expect(getPublicCubidConfig()).toEqual({
      issuer: cubidDefaults.issuer,
      passportBaseUrl: cubidDefaults.passportBaseUrl,
      clientId: "", clearPassPageId: "", redirectUri: "",
    });
    expect(getCubidServerConfig()).toEqual({
      configured: false, missing: ["CUBID_API_KEY", "CUBID_DAPP_ID"],
    });
  });

  it("uses one public client for both flows and derives alternate-port callbacks", () => {
    vi.stubEnv("NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID", " public-client ");
    const origin = "http://127.0.0.1:3001";
    expect(getPublicCubidConfig(origin)).toMatchObject({
      clientId: "public-client", redirectUri: `${origin}/auth/callback`,
    });
    expect(getSiwcDemoConfig(new NextRequest(origin, {
      headers: { host: "127.0.0.1:3001" },
    }))).toEqual({
      configured: true, clientId: "public-client", issuer: cubidDefaults.issuer,
      redirectUri: `${origin}/api/cubid/siwc/callback`, scope: ["openid", "profile", "email"],
    });
  });

  it("preserves existing server-only clients and callback overrides", () => {
    vi.stubEnv("NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID", "browser-client");
    vi.stubEnv("CUBID_SIWC_CLIENT_ID", "existing-server-client");
    vi.stubEnv("CUBID_SIWC_ISSUER_URL", "https://existing-issuer.example");
    vi.stubEnv("CUBID_SIWC_REDIRECT_URI", "https://app.example/api/cubid/siwc/callback");
    vi.stubEnv("CUBID_SIWC_SCOPE", "openid email");
    expect(getSiwcDemoConfig(new NextRequest("https://app.example"))).toEqual({
      configured: true, clientId: "existing-server-client", issuer: "https://existing-issuer.example",
      redirectUri: "https://app.example/api/cubid/siwc/callback", scope: ["openid", "email"],
    });
    expect(getPublicCubidConfig().clientId).toBe("browser-client");
  });

  it("falls back from whitespace overrides to shared configuration", () => {
    for (const key of configKeys) vi.stubEnv(key, "  ");
    vi.stubEnv("NEXT_PUBLIC_CUBID_ISSUER_URL", "https://test-issuer.example");
    vi.stubEnv("NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID", "shared-client");
    vi.stubEnv("NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL", "https://test-passport.example");
    vi.stubEnv("CUBID_API_KEY", "fixture-api-key");
    vi.stubEnv("CUBID_DAPP_ID", "42");
    expect(getSiwcDemoConfig(new NextRequest("https://app.example"))).toMatchObject({
      configured: true, clientId: "shared-client", issuer: "https://test-issuer.example",
      redirectUri: "https://app.example/api/cubid/siwc/callback", scope: ["openid", "profile", "email"],
    });
    expect(getCubidServerConfig()).toEqual({
      configured: true,
      config: { apiKey: "fixture-api-key", dappId: "42", baseUrl: "https://test-passport.example" },
    });
    expect(getPublicCubidConfig("https://app.example")).toMatchObject({
      issuer: "https://test-issuer.example", clientId: "shared-client",
      passportBaseUrl: "https://test-passport.example",
      redirectUri: "https://app.example/auth/callback",
    });
  });

  it("preserves a separate API origin override", () => {
    vi.stubEnv("CUBID_API_KEY", "fixture-api-key");
    vi.stubEnv("CUBID_DAPP_ID", "42");
    vi.stubEnv("NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL", "https://passport.example");
    vi.stubEnv("CUBID_API_BASE_URL", "https://api.example");
    expect(getCubidServerConfig()).toMatchObject({
      configured: true, config: { baseUrl: "https://api.example" },
    });
  });

  it("preserves a browser callback override without using server settings", () => {
    vi.stubEnv("NEXT_PUBLIC_CUBID_REDIRECT_URI", "https://browser.example/auth/callback");
    vi.stubEnv("CUBID_SIWC_CLIENT_ID", "private-server-config");
    vi.stubEnv("CUBID_SIWC_ISSUER_URL", "https://server-issuer.example");
    vi.stubEnv("CUBID_API_KEY", "fixture-api-secret");
    vi.stubEnv("CUBID_SIWC_COOKIE_SECRET", "fixture-cookie-secret");
    vi.stubEnv("CUBID_DAPP_ID", "fixture-server-app");
    const config = getPublicCubidConfig("https://current.example");
    expect(config.redirectUri).toBe("https://browser.example/auth/callback");
    expect(config.issuer).toBe(cubidDefaults.issuer);
    expect(config.clientId).toBe("");
    expect(JSON.stringify(config)).not.toMatch(/fixture-|private-server|server-issuer/);
  });

  it("still requires an explicitly registered client and production cookie key", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(getSiwcDemoConfig(new NextRequest("https://app.example"))).toMatchObject({
      configured: false,
      missing: expect.arrayContaining([
        "CUBID_SIWC_CLIENT_ID or NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID",
        "CUBID_SIWC_COOKIE_SECRET (at least 32 random characters)",
      ]),
    });
  });

  it("fails the protected API safely without credentials or fixture bindings", async () => {
    const response = await POST(new NextRequest("https://app.example/api/cubid/server-demo", {
      method: "POST", headers: { origin: "https://app.example" },
      body: JSON.stringify({ operation: "ensure-user" }),
    }));
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      mode: "not_configured", missing: expect.arrayContaining([
        "CUBID_API_KEY", "CUBID_DAPP_ID", "CUBID_DEMO_SUBJECT", "CUBID_DEMO_EMAIL",
      ]),
    });
  });

  it("ships seven main settings and no populated credentials in either example", () => {
    const readEntries = (file: string) => Object.fromEntries(
      readFileSync(file, "utf8").split(/\r?\n/u)
        .filter(line => line && !line.startsWith("#"))
        .map(line => { const split = line.indexOf("="); return [line.slice(0, split), line.slice(split + 1)]; }),
    );
    const main = readEntries(".env.example");
    expect(Object.keys(main)).toHaveLength(7);
    expect(main.NEXT_PUBLIC_CUBID_ISSUER_URL).toBe(cubidDefaults.issuer);
    expect(main.NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL).toBe(cubidDefaults.passportBaseUrl);
    for (const [key, value] of Object.entries({ ...main, ...readEntries(".env.optional.example") })) {
      if (!["NEXT_PUBLIC_CUBID_ISSUER_URL", "NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL"].includes(key)) {
        expect(value, key).toBe("");
      }
    }
  });
});
