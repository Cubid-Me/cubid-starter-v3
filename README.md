# Cubid Starter v3

A full-stack Next.js App Router example for the public
[Cubid SDK](https://github.com/Cubid-Me/cubid-sdk). It demonstrates
app-scoped identity, proof of personhood, Sign in with Cubid (SIWC),
ClearPass Verify, comms preferences, and hosted wallet recovery.
The [TanStack starter](https://github.com/Cubid-Me/cubid-tan-starter) is
the sibling for TanStack Start. Earlier starters
[v1](https://github.com/Cubid-Me/cubid-starter-v1) and
[v2](https://github.com/Cubid-Me/cubid-starter-v2) are deprecated archives.

## Start A Project

Use **Use this template** on GitHub, or run:

```sh
gh repo create my-app --template Cubid-Me/cubid-starter-v3 --private --clone
cd my-app
cp -n .env.example .env.local
pnpm install --frozen-lockfile
pnpm dev
```

Use Node 24 LTS (see `.node-version`) and the pnpm version in
`package.json`. This starter runs on Node, including its crypto and
compression helpers. An Edge runtime is not supported.

GitHub templates start new history. Fork the repo instead if you intend to
regularly merge upstream changes. The template normally uses the default
branch. To try a merged `dev` snapshot before it is promoted to `main`,
add `--include-all-branches` when creating the repo, then switch to `dev`.
You can also clone this repository directly and run the setup commands
from its checkout. No sibling SDK checkout is required.

Open [localhost:3000](http://localhost:3000). Missing Cubid configuration
does not prevent the starter from running. For another port, use
`pnpm dev --port 3001` and register both exact corresponding callback URIs.
The starter derives callback URLs from the current origin, including its port.
Keep existing `.env.local` files: `cp -n` does not overwrite credentials.

## App Values And Safe Defaults

The main [`.env.example`](.env.example) has seven settings. Two public
service URLs are pre-populated and also defaulted in code. The other values
belong to your app; there are no shared credentials or fixture IDs.

| Variable | Required for | Default / where to find your value |
| --- | --- | --- |
| `NEXT_PUBLIC_CUBID_ISSUER_URL` | Both sign-in demos | `https://id.cubid.me`; change only for another issuer |
| `NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL` | Hosted flows and server API origin | `https://passport.cubid.me`; change only for another Cubid deployment |
| `NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID` | Both sign-in demos | The `client_id` from issuer registration below, not your dapp ID |
| `CUBID_SIWC_COOKIE_SECRET` | Production server SIWC; recommended locally | Generate your own with `openssl rand -hex 32`; keep stable across instances |
| `CUBID_API_KEY` | Protected server API calls | Your dedicated demo app's API key in [Cubid Admin](https://admin.cubid.me/); start at the [developer dashboard](https://www.cubid.me/dashboard.html) |
| `CUBID_DAPP_ID` | Protected API demo and webhooks | The same demo app's ID in Cubid Admin, not its OIDC client ID; server-only |
| `NEXT_PUBLIC_CUBID_CLEARPASS_PAGE_ID` | ClearPass Verify only | The page ID from your demo app's ClearPass page settings |

Only `NEXT_PUBLIC_*` entries are browser-safe. They are fixed into the
browser bundle at build time: restart local development after changes and
rebuild deployed apps. API keys, cookie keys, registration management tokens,
service-role keys, database URLs and recovery material must stay server-side.
The in-app env panel is a static guide; it never displays configured values.

Vercel **Production**, **Preview** and **Development** are independent scopes.
A production-only `CUBID_DAPP_ID` does not configure local or preview demos.
Provision each environment deliberately; do not copy production credentials
into a preview. The starter does not change provider settings or registrations.

## Register A Cubid OIDC Client

Read [issuer discovery](https://id.cubid.me/.well-known/openid-configuration)
to find the registration endpoint. It takes a JSON **POST**, not browser
navigation. For a new local client serving both demos, run this once:

```sh
(
  test ! -e .env.oidc-registration.local.json || exit 1
  umask 077
  curl --fail-with-body --silent --show-error https://id.cubid.me/register \
    --header 'Content-Type: application/json' \
    --output .env.oidc-registration.local.json \
    --data '{
      "client_name": "My app - local development",
      "client_type": "public_web",
      "token_endpoint_auth_method": "none",
      "grant_types": ["authorization_code"],
      "redirect_uris": [
        "http://localhost:3000/api/cubid/siwc/callback",
        "http://localhost:3000/auth/callback"
      ],
      "default_scopes": ["openid", "profile", "email"],
      "allowed_scopes": ["openid", "profile", "email"]
    }'
)
node -p 'require("./.env.oidc-registration.local.json").client_id'
```

The saved response includes a private `registration_access_token` and
its `registration_client_uri` for managing the client. Keep the file
ignored and private; only the returned `client_id` belongs in the app
configuration. The public-web client uses PKCE and no client secret.

Set these in `.env.local` and restart the server:

```dotenv
NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID=your-registered-client-id
```

Use exactly the registered scheme, host, port and path. `localhost` and
`127.0.0.1` are different callback hosts. Register a separate production
client with both exact HTTPS callbacks. A single public client is suitable
only when both flows use compatible scopes and client policies. Keep existing
separate registrations using the overrides below rather than migrating them
silently: client changes can change pairwise subjects and require rebinding
the protected fixture. A dapp API key and an OIDC client ID are unrelated.

## Configure Only What You Use

| Demo | Configuration |
| --- | --- |
| Server-mediated SIWC | Shared public OIDC client ID; cookie secret in production. Issuer and callback default automatically |
| Browser sign-in | Same public OIDC client ID; register `/auth/callback` on that client |
| ClearPass Verify | ClearPass page ID and a resolved app-scoped Cubid user ID; Passport origin defaults automatically |
| Notification preferences | Passport-authenticated session provider and an origin permitted by Passport; otherwise the starter links to hosted Passport |
| Wallet recovery | A short-lived recovery session ID from the server helper; Passport origin defaults automatically |
| Protected server API demo | Server SIWC, `CUBID_API_KEY`, `CUBID_DAPP_ID`, `CUBID_DEMO_SUBJECT`, and `CUBID_DEMO_EMAIL` |
| Recovery server helper | Protected server API demo plus `CUBID_DEMO_RECOVERY_BUNDLE_ID` and, if needed, `CUBID_DEMO_RECOVERY_PROVIDER_KEY` |
| Credential status webhook | `CUBID_DAPP_ID`, `CUBID_WEBHOOK_SECRET`, `CUBID_DEMO_DATABASE_URL`, and the example SQL schema |

`NEXT_PUBLIC_*` settings can appear in the browser bundle. Never put a
dapp API key, service-role key, recovery bundle, registration management
token, or cookie key there. The server demo returns a safe setup response
when credentials are missing. The demo authorizes only one test identity,
not a general audience. Use a dedicated demo dapp and a protected preview.

### Optional Fixtures And Storage

Copy only the entries you need from [`.env.optional.example`](.env.optional.example)
into your existing `.env.local`; do not replace that file or copy blank
overrides over working credentials.

| Server-only variable | Where to find it / when needed |
| --- | --- |
| `CUBID_DEMO_SUBJECT` | Verified `sub` in the server SIWC session panel after signing in with the designated test identity and this environment's client |
| `CUBID_DEMO_EMAIL` | The email of that same controlled test fixture; configure both entries before protected API calls |
| `CUBID_DEMO_RECOVERY_BUNDLE_ID` | ID of an already-enrolled, disposable recovery bundle for the same dapp user; never the recovery material |
| `CUBID_DEMO_RECOVERY_PROVIDER_KEY` | Optional provider identifier associated with that fixture, not a wallet private key |
| `CUBID_WEBHOOK_SECRET` | Signing secret for your app's credential-status webhook subscription in Cubid Admin |
| `CUBID_DEMO_DATABASE_URL` | A dedicated Postgres connection URL from your database provider; apply `docs/credential-webhook.sql` first |

These are optional for running the app, not optional for the features that
use them. Missing API credentials or test-identity bindings return a safe
`503 not_configured` response; no live credentialed call is attempted.
Comms requires a supported Passport session integration and allowed origin,
not another env variable or a pasted SIWC access token.

### Existing And Advanced Overrides

All previous variable names remain supported. Nonblank overrides take
precedence; whitespace-only entries fall back to the shared setting/default.

| Override | Behavior when unset or blank |
| --- | --- |
| `CUBID_SIWC_ISSUER_URL` | Uses `NEXT_PUBLIC_CUBID_ISSUER_URL`, then `https://id.cubid.me` |
| `CUBID_SIWC_CLIENT_ID` | Uses `NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID`; no shared client ID default |
| `CUBID_SIWC_REDIRECT_URI` | Uses the request origin + `/api/cubid/siwc/callback` |
| `NEXT_PUBLIC_CUBID_REDIRECT_URI` | Uses the browser origin + `/auth/callback` |
| `CUBID_API_BASE_URL` | Uses `NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL`, then `https://passport.cubid.me` |
| `CUBID_SIWC_SCOPE` | Uses `openid profile email`; must be allowed by the server client |

No new app-origin setting is needed. Exact callback allowlisting is still
required at the issuer. For custom reverse proxies or canonical origins,
set the explicit callback overrides and serve callbacks on the same app
origin so their transaction cookies are available. Server-only client
overrides do not configure the browser-only demo.

## Run The Full Reference Flow

1. In a protected preview, register a public-web OIDC client with
   `/api/cubid/siwc/callback` (server) and `/auth/callback` (browser), or
   retain separate clients through the existing overrides when needed.
   Use the exact HTTPS preview origin. Configure browser settings before
   building. Never reuse the public site's client for the preview.
2. Sign in with the designated test identity in the server SIWC panel.
   Read its verified app-scoped `sub` from the session panel and configure
   it as the server-only `CUBID_DEMO_SUBJECT` for this client. Set the email
   of that same fixture as `CUBID_DEMO_EMAIL`. This is an explicit operator
   binding, not email-based account linking or permission for arbitrary users.
   After redeploying, clear the old starter session and sign in again.
3. Click **Resolve test user**, then run identity, stamps and humanity score.
   The stable app account ID derives from the verified issuer, client and
   subject. The Cubid dapp user ID is separate and is bound to the short-lived
   HttpOnly session after resolution. Follow-up requests contain only an
   operation. Repeat after signing in again and compare the IDs.
4. Configure a ClearPass page for the demo dapp. The resolved dapp user ID
   populates the ClearPass launcher; complete the hosted check and rerun
   stamps to see the resulting signal. Test **Browser sign-in with Cubid**
   separately from the server flow.
5. Use a disposable, already-enrolled recovery bundle for that dapp user.
   Run **Recovery bundle status**, then **Start recovery release**. The
   protected server helper hands the short-lived session to the hosted
   launcher. Complete the hosted recovery steps with the test passkey
   and recheck status. This starter does not call the material-returning
   completion API, create wallets, or sign transactions.

### Notification Channels And Preferences

`@cubid/comms` expects a Passport user session, not the access token from
either SIWC panel. The standalone starter links to hosted Passport. When
embedding the example in an app that already has a supported Passport
session integration, pass its short-lived token provider to
[`PassportCommsDemo`](src/components/cubid/browser-demo.tsx). Passport must
permit the app origin. This component only reads redacted metadata and
does not ask users to paste or store tokens.

### Duplicate Accounts And Merge

An app may submit a credential it holds without consent to learn whether
it is listed. A status caused by the request prompts the user to merge
through the Cubid-hosted link when available. Never look up or display the
other account. The pinned SDK preserves the upstream status on `raw`; the
starter reads only the allowlisted status, origin, and merge handoff.

For the optional webhook, initialize a dedicated Postgres database with
[`docs/credential-webhook.sql`](docs/credential-webhook.sql). Give the
runtime role only the privileges it needs for the event inbox. Configure
the subscription secret server-side and subscribe to
`credential.status_changed` at `/api/cubid/webhooks` in Cubid Admin.
The route verifies the timestamp and HMAC over the unmodified request
body, accepts retries idempotently by dapp and event ID, and records
pre-existing statuses in a durable notification queue. Use your app's
notification worker to consume pending rows; this example does not send
messages. Do not log the raw payload or signing headers.

`CUBID_SIWC_COOKIE_SECRET` is required in production. Generate it with
`openssl rand -hex 32`; keep it stable across instances. Development uses a
process-local key when it is unset. `CUBID_SIWC_SCOPE` defaults to
`openid profile email`. Authorization always uses public issuer discovery.
The previous deployment-health panel and its diagnostic URL override have
been removed; existing private env files need not be changed.

### Browser SDK Transport

The React demo still owns PKCE, state, nonce, token validation and its browser
session through `@cubid/auth-react`. Its `fetch` adapter uses the starter-local
`POST /api/cubid/browser-oidc` transport because the hosted issuer does not
currently permit cross-origin discovery from arbitrary relying parties.
This is a **server-assisted browser SDK example**, not a standalone SPA.
It does not change Cubid production CORS settings or implement an issuer.

The transport relays only discovery, JWKS, authorization-code exchange and
UserInfo from the configured public issuer. Endpoints must match discovery
and the issuer origin exactly; token exchange is pinned to this public client,
callback and PKCE grant. It rejects unknown URLs, headers, grants, methods and
oversized bodies, follows no redirects and never attaches dapp credentials.
It strips non-public/unknown response fields and stores no tokens. Browser
tokens are returned only to the SDK that initiated the public-client flow;
the UI shows presence flags, not their values. A separate SPA needs the
issuer operator to enable its legitimate origin rather than copying a proxy
with arbitrary URL forwarding or disabling browser protections.

The [public API boundary review](docs/public-api-boundary.md) explains what
the starter demonstrates and which operational/private surfaces it excludes.

## Reuse SIWC Without The Demo UI

The demo never gates the starter. The
[`useSiwcSession` hook](src/hooks/use-siwc-session.ts) exposes session state,
`signIn()`, `clearSession()`, `refresh()`, and safe start diagnostics.
It reads the local session on load, focus, and expiry. The
[standalone panel](src/components/cubid/siwc-panel.tsx) renders the traces.

The [server callback](src/lib/cubid/siwc-callback.ts) validates state,
ID-token signature, issuer, audience, nonce, and userinfo subject. To map
the verified identity to an app account, adapt the callback route:

```ts
import type { NextRequest } from "next/server";
import { handleSiwcCallback } from "@/lib/cubid/siwc-callback";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  return handleSiwcCallback(request, {
    onAuthenticated: async ({ issuer, clientId, subject }) => ({
      accountId: await resolveAccount(issuer, clientId, subject),
    }),
  });
}
```

`resolveAccount` is your own server function. The hook runs only after
verification. It can return only `{ accountId }`, an opaque browser-safe
identifier of 1–128 ASCII letters, digits, hyphens or underscores, or
`undefined`. Other fields, invalid values and exceptions fail closed.
Verified claims are available server-side for mapping, but do not copy raw
claims, credentials, or authorization roles into this summary.

The demo uses encrypted, authenticated HttpOnly cookies with bounded
payloads, short expiry, and a port-specific suffix for alternate local
ports. It persists no tokens. Clearing the starter session does not end
Cubid SSO; the panel offers a separate discovered Cubid logout link.
Production applications should use their own server session and access
checks rather than treating demo status as authorization.

## Validation And Release

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The browser suite starts a loopback test issuer and exercises real PKCE,
RS256 verification, session refresh/reset, redaction, and signature
rejection. It does not use hosted credentials or prove real passkey login.
The [shared release contract](docs/starter-acceptance.md) includes the manual
hosted acceptance check. Run a production build with `pnpm start`.

After deployment, run `pnpm smoke:hosted https://starter.cubid.me` (or
manually dispatch **Starter hosted smoke**). It checks the live hostname,
canonical UI and route contract, exact callback, PKCE, launch trace redaction
and safe callback rejection. It does not authenticate a user or use secrets.
Use the checked-in Vercel build settings and verify the custom hostname
after promotion; a manually assigned alias may still point to the old build.

Licensed under [Apache-2.0](LICENSE), matching the public Cubid SDK.
