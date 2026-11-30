// Public defaults only. Server credentials must never be added to this module.
export const cubidDefaults = {
  issuer: "https://id.cubid.me",
  passportBaseUrl: "https://passport.cubid.me",
  loginBaseUrl: "https://login.cubid.me",
  scope: "openid profile email",
} as const;

export function nonBlank(value: string | undefined): string | undefined {
  return value?.trim() || undefined;
}

export function getPublicCubidConfig(browserOrigin = "") {
  // Next.js requires literal env references to inline browser-safe settings.
  return {
    clearPassPageId: nonBlank(process.env.NEXT_PUBLIC_CUBID_CLEARPASS_PAGE_ID) ?? "",
    clientId: nonBlank(process.env.NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID) ?? "",
    issuer: nonBlank(process.env.NEXT_PUBLIC_CUBID_ISSUER_URL) ?? cubidDefaults.issuer,
    passportBaseUrl:
      nonBlank(process.env.NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL) ?? cubidDefaults.passportBaseUrl,
    redirectUri: nonBlank(process.env.NEXT_PUBLIC_CUBID_REDIRECT_URI) ??
      (browserOrigin ? `${browserOrigin}/auth/callback` : ""),
  };
}
