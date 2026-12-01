# Public API Boundary

This starter demonstrates useful relying-party APIs, not Cubid's internal
application, operations or control-plane implementation. An HTTP route being
reachable is not enough to make it an appropriate developer-facing example.

## Included Surfaces

| Surface | Developer purpose | Data boundary |
| --- | --- | --- |
| OIDC discovery, authorization, token exchange, JWKS, UserInfo and discovered logout | Standards-based public-client PKCE and verified app sessions through `@cubid/auth` / `@cubid/auth-react` | Only registered public clients and exact callbacks; signature/state/nonce/issuer/audience validation remain mandatory. Tokens, codes and personal details are not rendered in traces. |
| `@cubid/core` user resolution, identity, stamps and score | Resolve a controlled test user and consume disclosed app-scoped signals | Server-only dapp key; fixture subject/email binding; follow-ups use the session's resolved dapp user ID. No arbitrary identity lookup or cross-app enumeration. |
| `@cubid/browser` / `@cubid/react` hosted ClearPass handoff | Launch the registered verification page for the resolved app-scoped user | Hosted flow owns verification. No private provider endpoints or implementation are exposed. |
| `@cubid/comms` channel/preference metadata | Let an already-authorized Passport user read its redacted communication settings | Requires a supported Passport session provider and permitted origin. The standalone app uses the hosted Passport handoff; an SIWC token is not a substitute. |
| `@cubid/core` recovery status/release-start and hosted recovery launcher | Start user-authorized recovery for one app-owned, disposable enrolled bundle | Metadata and short-lived handoff only. No recovery material in browser env, traces or dapp responses; no wallet creation/signing example. |
| Credential status and signed credential-status webhook | Let the submitting app handle a duplicate-credential outcome without learning the colliding account | Only allowlisted status/origin and a Cubid-hosted merge handoff. Inbox stores app-scoped metadata, not raw credentials, another account or arbitrary webhook payload. |

The credential-status example follows the public consumer handoff tracked in
[starter issue 6](https://github.com/Cubid-Me/cubid-starter-v3/issues/6).
The pinned SDK preserves that extension in `raw`; it is read through a strict
projection rather than displayed wholesale. Live producer/subscription support
must be qualified before enabling it in a deployment. A public intended
contract is not proof that every hosted environment has deployed it.

## Explicitly Excluded

- Operational deployment/build diagnostics, infrastructure origin lists and
  private service configuration. The previous deployment-health UI/route was
  removed; it is not a necessary relying-party API.
- Cubid internal passkey, consent interaction, account administration,
  database/service-role, provider or signing endpoints.
- Raw upstream responses, error payloads/stacks, arbitrary OIDC claim
  extensions, issuer session IDs, token IDs, token hashes and global Cubid IDs.
- Other accounts' identities, cross-dapp bundle lists, raw channel
  destinations, graph/KYC/provider internals and recovery bundle material.
- Deprecated wallet-generation and normal transaction-signing surfaces, even
  when a compatibility export remains in a public SDK package.

The SDK's retained `raw` fields are a compatibility mechanism, not permission
to expose their contents. This app projects the specific public fields it
needs. Public key material in JWKS is intentionally public; private JWK
components are never relayed.

## Starter Routes Are Not Cubid APIs

`/api/cubid/siwc/*`, `/api/cubid/server-demo`, `/api/cubid/browser-oidc` and
`/api/cubid/webhooks` belong to this Next.js relying party. They do not define
new Cubid issuer, Admin or Passport contracts.

The browser SDK transport is finite, not a general proxy: only the configured
issuer's discovered public metadata, code exchange and UserInfo are eligible.
Same-origin POST, exact endpoint/method/client/callback checks, body limits,
no redirects/cookie forwarding and explicit response projections apply. It
does not call or proxy registration management, administration, health,
revocation, recovery completion or internal interaction endpoints.

## Review Findings Addressed

1. **Operational diagnostics (Low):** the former health route/panel exposed
   deployment/configuration details with no essential SDK integration purpose.
   Removed instead of documenting it as a public API.
2. **Open-ended claims (Medium privacy hardening):** recursive denylist
   redaction alone could retain new/private issuer extensions. Session/trace
   claim output now uses an explicit standard-claim projection followed by
   personal-data redaction. Authentication still validates the original signed
   token before projecting display data.
3. **Error handling (Low):** browser launch displayed only error status and
   callback failure rendered no fallback. Known safe error codes/messages and
   a return link now replace blank/raw diagnostics; callback query values are
   removed from the current history entry after processing.

These findings concern starter exposure and developer ergonomics. They do not
claim that the underlying Cubid service is exploitable, or authorize changes
to production API policies. Fixture availability, provider enrollment and
hosted acceptance remain separate gates.
