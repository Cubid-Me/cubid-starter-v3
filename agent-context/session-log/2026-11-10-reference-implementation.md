# Cubid starter full reference implementation

- Base: `main` at `b76544ffd4831411e275182c6aa80932b0bd6183`.
- Identity: Bind one configured verified SIWC subject to a test email, resolve the dapp user with the public SDK, and retain its ID only in the authenticated starter cookie. Follow-ups reject supplied IDs and use the resolved user and pinned recovery fixture. A returning identity maps to the same opaque app account ID.
- Browser: Pass the resolved user and short-lived release session to the ClearPass and recovery launchers. Browser-only sign-in and comms remain independently configured.
- Release: Checked-in frozen Vercel build, Node 24, credential-free hosted smoke command and manually dispatchable workflow.
- Credential lifecycle: Allowlist merge handoffs from the SDK's raw result. Add a v3 webhook receiver with raw-body HMAC, freshness checks and a Postgres event inbox with idempotent notification queueing.
- Validation: Node 24 lint, typecheck, 38 unit tests, build and five Chromium tests passed. Expanded loopback test verifies repeat resolution, identity/stamps/score, recovery status and release start, request ownership and merge-prompt redaction. The hosted smoke passed against the existing production SIWC deployment. Webhook signature/validation and store handoff passed unit tests; Postgres runtime and real delivery are pending.
- Pending: Dedicated demo dapp, ClearPass page, disposable recovery bundle, and test-only webhook subscription/storage. Admin access requires the operator to sign in. Production configuration remains unchanged.
