export type CredentialStatus = {
  status: "clean" | "greylisted" | "blacklisted";
  origin: "this_request" | "pre_existing" | null;
  merge: { available: boolean; url: string | null };
};

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function readCredentialStatus(value: unknown): CredentialStatus | null {
  const status = asRecord(value);
  if (!status || (status.status !== "clean" && status.status !== "greylisted" &&
    status.status !== "blacklisted")) return null;

  const origin = status.origin === "this_request" || status.origin === "pre_existing"
    ? status.origin : null;
  const merge = asRecord(status.merge);
  let url: string | null = null;
  if (origin && status.status !== "clean" && merge?.available === true && typeof merge.url === "string") {
    try {
      const parsed = new URL(merge.url);
      if (["https://login.cubid.me", "https://passport.cubid.me", "https://id.cubid.me"].includes(parsed.origin)
        && !parsed.username && !parsed.password) url = parsed.href;
    } catch {
      // Ignore malformed handoff links.
    }
  }
  return { status: status.status, origin, merge: { available: url !== null, url } };
}
