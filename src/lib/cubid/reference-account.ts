import "server-only";

import { createHash } from "node:crypto";
import type { SiwcCallbackOptions } from "./siwc-callback";
import { normalizeSiwcIssuer } from "./siwc-demo";

export function getReferenceFixture() {
  const subject = process.env.CUBID_DEMO_SUBJECT?.trim();
  const email = process.env.CUBID_DEMO_EMAIL?.trim();
  return subject && email ? { subject, email } : null;
}

export function referenceAccountId(issuer: string, clientId: string, subject: string) {
  return createHash("sha256")
    .update(JSON.stringify([normalizeSiwcIssuer(issuer), clientId, subject]))
    .digest("base64url");
}

export const mapReferenceAccount: NonNullable<SiwcCallbackOptions["onAuthenticated"]> =
  async ({ issuer, clientId, subject }) => {
    if (subject !== getReferenceFixture()?.subject) return undefined;
    return { accountId: referenceAccountId(issuer, clientId, subject) };
  };
