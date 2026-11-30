# Starter v3 configuration simplification

Date: 2026-11-30
Coordination: T1133
Checkout: `/Volumes/MiniBot/src/cubid/cubid-starter-v3`
Branch: `codex/full-reference-implementation`

## Scope

User authorized local implementation of the environment rationalization,
safe defaults, README and in-app guidance. Preserve credentials and leave
production unchanged. Noak subsequently reported renaming the saved public
app ID to `CUBID_DAPP_ID` with Production-only scope; keep this canonical
server-only name rather than adding a public alias. No provider readback
or mutation was needed for this source change.

## Changes

- Seven-entry `.env.example` with shared public issuer and Passport defaults,
  no populated credentials or app-specific identifiers.
- Separate `.env.optional.example` for protected fixtures, recovery, webhook
  storage and previous advanced overrides. Explicit gitignore allowlist.
- Shared public defaults and blank-aware configuration fallback. Preserve
  nonblank server issuer/client/redirect/API overrides and existing cookies.
- Browser callback and launcher share a hydration-safe origin resolver;
  callbacks use the existing origin handling without another env variable.
- README and responsive env panel explain where each value comes from,
  developer dashboard/Admin links, both registered callbacks, build-time
  public settings and independent deployment scopes. Fixture authorization,
  webhook signing and recovery boundaries are unchanged.
- Nine configuration tests and two desktop/mobile browser checks added.

## Validation

- Node 24: lint, typecheck, 47 unit tests, production build and 7 Playwright
  tests passed (including existing PKCE/signature/expiry/protected API checks).
- Initial new test had a syntax typo; corrected before the passing run.
- Build used process-only fake API/cookie secret canaries. No canary occurred
  in any of the 27 built client assets. No real credential values logged.
- Inspected desktop/mobile screenshots; env panel has no horizontal overflow.
- `.env.local` and all three ignored OIDC registration response files checked
  against their pre-edit SHA-256 digests; unchanged. No credential files edited.
- Existing unrelated dirty/planning files retained. No commit, push,
  registration, hosted sign-in, credential rotation or deployment performed.
- Local dev server started at `http://localhost:3000` for inspection.

Live fixture provisioning and hosted acceptance remain separate gates. These
local tests do not establish hosted passkey, ClearPass or recovery acceptance.

## Dev Delivery (T1135)

- User authorized committing these changes and delivery to `dev` only.
- Publish source: `codex/full-reference-implementation`, containing the earlier
  committed guarded reference implementation and Passport comms separation.
  Target `dev` through a PR with CI and automatic Codex review; no direct push.
- Keep unrelated untracked audit/planning documents and the prior reference
  preview log modification local. Stage only this simplification's source,
  examples, README, tests and session log.
- Read-only Vercel metadata confirms the project is not Git-linked and
  `starter.cubid.me` remains on `dpl_AzCfNwzqjfLYvdCLcP1d63SyGURy`.
  Main remains `b76544ffd4831411e275182c6aa80932b0bd6183`. No deployment,
  alias, registered client, environment setting or credential change authorized.

### PR 9 Review Follow-up

- Initial CI passed on `0d1698c`; marked ready exactly once. Automatic Codex
  review completed with one P2: a trailing slash accepted by discovery could
  fail the protected fixture's issuer comparison/account-ID hash.
- Reproduced the issue with three failing regression cases before fixing it.
  Reuse discovery's issuer normalization for fixture comparison and hashing;
  retain the exact discovered issuer in the transaction so callback `iss`
  validation remains strict and consistent with signed-token validation.
- Add five fixture-binding tests, including distinct-issuer rejection. Configure
  the signed-issuer browser suite with a trailing-slash issuer to exercise
  the real start/callback and protected API flow through this edge case.
- No new review request after the fix; reply/resolve the original thread and
  require green CI on the fix commit before merge. Production boundary unchanged.
- Fix validation: Node 24 lint, typecheck, all 52 unit tests, production build
  and all seven browser tests passed. The browser flow includes strict callback
  `iss`, RS256 verification and successful protected user/score/recovery helpers
  with the trailing-slash configuration. Client canary scan remains clean.
