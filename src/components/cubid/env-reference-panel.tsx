import { ExternalLink, KeyRound } from "lucide-react";
import { cubidDefaults } from "@/lib/cubid/config";

const setup = [
  {
    name: "NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID",
    scope: "Public / Sign-in",
    detail: "Use the client_id from issuer registration, not the dapp ID. Register both exact callback URLs below. One client can serve both demos when its scopes and policies allow it.",
  },
  {
    name: "CUBID_SIWC_COOKIE_SECRET",
    scope: "Server-only / Production required",
    detail: "Generate your own with openssl rand -hex 32. Keep it stable across server instances. Recommended locally; otherwise development uses a temporary process key.",
  },
  {
    name: "CUBID_API_KEY / CUBID_DAPP_ID",
    scope: "Server-only / Server API demo",
    detail: "Find your dedicated demo app's ID and API key in Cubid Admin, starting from the developer dashboard. Use the app ID, not an OIDC client ID. Each deployment environment needs its own configuration.",
  },
  {
    name: "NEXT_PUBLIC_CUBID_CLEARPASS_PAGE_ID",
    scope: "Public / ClearPass only",
    detail: "Use the page ID from the ClearPass page settings for your demo app. The launcher also needs the resolved app-scoped user ID.",
  },
];

const defaults = [
  {
    name: "NEXT_PUBLIC_CUBID_ISSUER_URL",
    scope: "Public / Shared issuer",
    detail: cubidDefaults.issuer,
  },
  {
    name: "NEXT_PUBLIC_CUBID_PASSPORT_BASE_URL",
    scope: "Public / Hosted flows and API origin",
    detail: cubidDefaults.passportBaseUrl,
  },
];

const optional = [
  {
    name: "CUBID_DEMO_SUBJECT / CUBID_DEMO_EMAIL",
    scope: "Server-only / Protected API fixture",
    detail: "Required before credentialed API calls. Sign in with the designated test identity in the server SIWC panel; copy its verified sub and bind that same fixture's email. Never authorize arbitrary email submissions.",
  },
  {
    name: "CUBID_DEMO_RECOVERY_BUNDLE_ID / CUBID_DEMO_RECOVERY_PROVIDER_KEY",
    scope: "Server-only / Recovery fixture",
    detail: "Use a disposable, already-enrolled bundle for the test user. The provider identifier is optional. Never configure or display recovery material.",
  },
  {
    name: "CUBID_WEBHOOK_SECRET / CUBID_DEMO_DATABASE_URL",
    scope: "Server-only / Webhook receiver",
    detail: "Use the signing secret from your Cubid webhook subscription and a dedicated Postgres connection URL from your database provider. Apply the example SQL schema first.",
  },
];

const overrides = [
  {
    name: "CUBID_SIWC_ISSUER_URL / CUBID_SIWC_CLIENT_ID",
    scope: "Server-only / Existing SIWC config",
    detail: "Override the shared issuer and public OIDC client for the server flow. Keep these for existing registrations or different client policies; changing the client may change the verified subject.",
  },
  {
    name: "CUBID_SIWC_REDIRECT_URI / NEXT_PUBLIC_CUBID_REDIRECT_URI",
    scope: "Server / Public / Exact callback overrides",
    detail: "Override the derived server and browser callback URLs respectively. Each must match the registration exactly, including scheme, host, port and path.",
  },
  {
    name: "CUBID_API_BASE_URL",
    scope: "Server-only / API origin override",
    detail: "Overrides the shared Passport origin for @cubid/core calls. Leave unset unless your API deployment differs.",
  },
  {
    name: "CUBID_SIWC_SCOPE / CUBID_SIWC_LOGIN_BASE_URL",
    scope: "Server-only / Advanced SIWC",
    detail: `Defaults: ${cubidDefaults.scope}; ${cubidDefaults.loginBaseUrl}. The Login URL is diagnostic only; authorization uses issuer discovery.`,
  },
];

function EnvRows({ items }: { items: typeof setup }) {
  return (
    <dl className="divide-y divide-[#edf0e9]">
      {items.map((item) => (
        <div className="grid gap-2 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-8" key={item.name}>
          <dt className="min-w-0">
            <code className="break-words text-xs font-semibold text-[#20362d]">{item.name}</code>
            <span className="mt-1 block text-xs text-[#596456]">{item.scope}</span>
          </dt>
          <dd className="min-w-0 break-words text-sm leading-6 text-[#596456]">{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EnvReferencePanel() {
  return (
    <section className="min-w-0 rounded-lg border border-[#d9ddd2] bg-white p-5 shadow-sm" aria-labelledby="env-heading">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3">
          <KeyRound className="mt-1 shrink-0 text-[#1f6f50]" size={20} aria-hidden="true" />
          <div>
            <h2 className="text-xl font-semibold" id="env-heading">Cubid env reference</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#596456]">
              Start with .env.example. Only configure the demos you need;
              keep API keys, cookie keys and fixture data out of NEXT_PUBLIC_*.
            </p>
          </div>
        </div>
        <a className="inline-flex h-10 w-fit shrink-0 items-center gap-2 rounded-md bg-[#1f6f50] px-4 text-sm font-semibold text-white transition hover:bg-[#18593f]"
          href="https://www.cubid.me/dashboard.html" target="_blank" rel="noreferrer">
          Developer dashboard <ExternalLink size={16} aria-hidden="true" />
        </a>
      </div>

      <div className="mt-6 border-t border-[#dce2d6] pt-4">
        <h3 className="text-sm font-semibold">Your app values</h3>
        <p className="mt-2 text-sm leading-6 text-[#596456]">
          Get app credentials in <a className="font-semibold text-[#1f6f50] underline" href="https://admin.cubid.me/" target="_blank" rel="noreferrer">Cubid Admin</a>.
          {" "}For the OIDC client, use the POST registration endpoint from
          {" "}<a className="font-semibold text-[#1f6f50] underline" href="https://id.cubid.me/.well-known/openid-configuration" target="_blank" rel="noreferrer">issuer discovery</a>;
          the README includes the registration command.
        </p>
        <EnvRows items={setup} />
      </div>

      <div className="border-t border-[#dce2d6] pt-4">
        <h3 className="text-sm font-semibold">Pre-populated defaults</h3>
        <EnvRows items={defaults} />
        <p className="mb-4 text-sm leading-6 text-[#596456]">
          Callbacks use the current origin automatically. Register
          {" "}<code className="break-all">http://localhost:3000/api/cubid/siwc/callback</code>
          {" "}and <code className="break-all">http://localhost:3000/auth/callback</code> locally.
          Use your exact HTTPS origin for hosted environments. Register a separate client per environment.
        </p>
      </div>

      <details className="border-t border-[#dce2d6] py-4">
        <summary className="cursor-pointer text-sm font-semibold">Protected fixtures and webhooks</summary>
        <p className="mt-3 text-sm leading-6 text-[#596456]">Copy the relevant entries from .env.optional.example. These are required only for their named flows.</p>
        <EnvRows items={optional} />
        <p className="text-sm leading-6 text-[#596456]">Notification preferences need a supported Passport session integration and permitted origin, not another env variable or an SIWC token. The standalone demo links to hosted Passport.</p>
      </details>

      <details className="border-t border-[#dce2d6] pt-4">
        <summary className="cursor-pointer text-sm font-semibold">Advanced and existing overrides</summary>
        <EnvRows items={overrides} />
        <p className="text-sm leading-6 text-[#596456]">Existing nonblank overrides take precedence; blank entries use defaults. Set public values before building. Production, Preview and Development settings are independent; a production-only value does not configure local or preview demos.</p>
      </details>
    </section>
  );
}
