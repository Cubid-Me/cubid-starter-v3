const publicClaimNames = new Set([
  "iss", "aud", "sub", "iat", "exp", "auth_time", "acr", "amr",
  "email_verified", "updated_at", "nonce", "email", "name", "picture",
]);

export function publicAuthClaims(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return Object.fromEntries(Object.entries(value).filter(([key, item]) => publicClaimNames.has(key) &&
    (item === null || ["string", "number", "boolean"].includes(typeof item) ||
      (["amr", "aud"].includes(key) && Array.isArray(item) && item.every(v => typeof v === "string")))));
}

const errorMessages: Record<string, string> = {
  missing_transaction: "No sign-in request was found. Return to the starter and start again.",
  discovery_fetch_failed: "Cubid discovery could not be reached. Retry sign-in or check the configured issuer.",
  discovery_request_failed: "Cubid discovery is unavailable. Retry sign-in later.",
  state_mismatch: "The sign-in response did not match this request. Start sign-in again.",
  invalid_id_token_signature: "The sign-in response could not be verified. Start sign-in again.",
  access_denied: "Sign-in was cancelled or declined. You can start again.",
};

export function publicAuthError(error: unknown) {
  const code = error && typeof error === "object" && "code" in error &&
    typeof error.code === "string" && Object.hasOwn(errorMessages, error.code)
    ? error.code : "sign_in_failed";
  return { code, message: errorMessages[code] ?? "Cubid sign-in could not be completed. Return to the starter and try again." };
}
