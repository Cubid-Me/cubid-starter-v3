import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const app = "http://127.0.0.1:4301";
const issuer = "http://127.0.0.1:4302";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { ...devices["Desktop Chrome"], baseURL: app },
  webServer: [
    {
      command: "node e2e/issuer.mjs",
      url: `${issuer}/.well-known/openid-configuration`,
    },
    {
      command: "node e2e/app.mjs",
      url: app,
      env: {
        NEXT_PUBLIC_CUBID_ISSUER_URL: issuer,
        NEXT_PUBLIC_CUBID_OIDC_CLIENT_ID: "starter-e2e",
        NEXT_PUBLIC_CUBID_REDIRECT_URI: `${app}/auth/callback`,
        // Discovery/callback use the canonical issuer without this optional slash.
        CUBID_SIWC_ISSUER_URL: `${issuer}/`,
        CUBID_SIWC_CLIENT_ID: "starter-e2e",
        CUBID_SIWC_REDIRECT_URI: `${app}/api/cubid/siwc/callback`,
        CUBID_SIWC_COOKIE_SECRET: randomBytes(32).toString("hex"),
        CUBID_SIWC_SCOPE: "openid profile email",
        CUBID_API_BASE_URL: issuer,
        CUBID_API_KEY: "fixture-dapp-key",
        CUBID_DAPP_ID: "42",
        CUBID_DEMO_SUBJECT: "test-pairwise-subject",
        CUBID_DEMO_EMAIL: "private-fixture@example.test",
        CUBID_DEMO_RECOVERY_BUNDLE_ID: "rw_bundle_fixture",
      },
    },
  ],
});
