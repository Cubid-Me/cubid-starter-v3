# Browser auth and public API boundary

- UTC: 2026-12-01T04:43:13Z
- Agent: codex:019e5d94-015b-74f2-9a7a-0f9c720d97b4
- Coordination: T1179
- Branch: codex/public-api-browser-auth
- Base: dev 10e2e0b0f313b9616498b0a24d2622dbf00bb0dd

## Scope And Decisions

User requested browser SIWC/callback fixes, missing dedicated preview fixtures,
continued smoke acceptance and a review that exposes only useful public APIs.
Production deployments/settings and existing credentials must remain unchanged.

- The production issuer's origin policy is not changed. A constrained starter
  fetch adapter relays only public OIDC discovery, code exchange, JWKS and
  UserInfo to the configured issuer. SDK owns PKCE, state/nonce/signature and
  browser session handling. Document this as server-assisted, not a pure SPA.
- The route rejects other origins, methods, endpoints, clients, callbacks,
  grants and oversized requests; no arbitrary headers/cookies, redirects,
  dapp API credentials or internal endpoints are forwarded. Response fields
  are explicitly projected; private key components and upstream error details
  are discarded. Same-issuer endpoint checks apply to discovery too.
- Browser launch errors and callback errors have safe diagnostics and a return
  path. Callback query strings are cleared after processing. Local browser
  session clearing does not perform issuer-wide logout.
- Removed operational Login deployment-health route/UI and its obsolete env
  example/guide entry. Standard public issuer readiness remains an SDK topic.
- Standard claim projection precedes personal-data redaction, excluding
  issuer session/token IDs, token hashes and arbitrary/private extensions,
  including legacy trace cookies. Original signed token validation is unchanged.
- Public API review is in docs/public-api-boundary.md. Credential status/merge
  and credential.status_changed are intended public consumer contracts tracked
  by public starter #6 and cubid-docs #1; retain their allowlisted app-scoped
  metadata, not raw payloads or the colliding account. Do not confuse contract
  availability with a successful hosted fixture test.

## Validation

- Initial implementation: lint, 72 unit tests and typecheck after fixing a
  test parameter typing issue. Removed only stale generated Next dev validator
  for the deleted route; no local dev server was running.
- Browser test harness builds with explicit public loopback settings, then
  starts the production server. The issuer has no CORS headers and accepts
  both exact fixture callbacks. Browser protocol fetches must use the bounded
  transport; the only cross-origin UI navigation is hosted authorization.
- Ten browser tests pass: browser PKCE, actual RSA verification/UserInfo,
  callback success/error, safe launch error, reload/clear, responsive env guide
  and all existing server-flow checks. Early new test failures caught a callback
  heading race and a Next route-announcer locator ambiguity; both corrected.
- Final checks and new preview delivery/provisioning are recorded below as
  they happen. No live fixture acceptance is claimed from loopback tests.
- Final Node 24 validation: lint, typecheck, 73 unit tests and 10 browser tests
  passed. The browser harness includes `pnpm build` and production-mode start.
  `git diff --check` passed. No local test server was left running.
- Read-only Vercel preflight confirms Git remains linked to this repository,
  production branch is main, all previews are protected, and production remains
  dpl_AzCfNwzqjfLYvdCLcP1d63SyGURy. Existing five OIDC Preview settings are
  scoped to dev; candidate settings will be scoped to the feature branch only.
- Opened a separate Cubid Admin tab in the authorized Noak Chrome profile.
  It requires a fresh operator passkey sign-in before fixture provisioning.

## Remaining Gates

- Deploy only a protected preview of this candidate. Keep production at its
  prior deployment and main unchanged. Preserve unrelated dirty local notes.
- Dedicated dapp/API key, fixture subject/email, ClearPass page, disposable
  recovery bundle and webhook inbox/subscription still need provisioning.
- Use the approved operator UI for account-owned fixtures; do not extract
  browser tokens or use private runtime/service-role credentials as a shortcut.
- Any passkey, consent or consequential credential-generation approval needs
  the operator. No recovery material enters the starter browser or repo.
