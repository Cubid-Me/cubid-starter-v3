import { describe, expect, it } from "vitest";
import { publicAuthClaims, publicAuthError } from "./auth-public";

describe("public auth diagnostics", () => {
  it("keeps useful standard claims, not internal identifiers or arbitrary extensions", () => {
    expect(publicAuthClaims({ sub: "app-subject", iss: "https://id.cubid.me", amr: ["passkey"],
      email_verified: false, sid: "private-session", jti: "private-token-id", at_hash: "hash",
      internalUserId: "internal", providerDetails: { secret: "private" }, exp: { internal: true },
    })).toEqual({ sub: "app-subject", iss: "https://id.cubid.me", amr: ["passkey"], email_verified: false });
  });
  it("never displays arbitrary SDK error payloads", () => {
    expect(publicAuthError({ code: "upstream_private_failure", message: "private-detail", raw: "secret" }))
      .toEqual({ code: "sign_in_failed", message: expect.not.stringContaining("private") });
    expect(publicAuthError({ code: "missing_transaction", message: "private-detail" }).message)
      .toContain("start again");
  });
});
