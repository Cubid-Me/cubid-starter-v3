import { expect, test } from "@playwright/test";

test("resolves the same protected user across sign-ins and scopes follow-up calls", async ({ page }) => {
  const origin = "http://127.0.0.1:4301";
  const post = (data: object) => page.request.post("/api/cubid/server-demo", {
    data, headers: { origin },
  });
  await page.goto("/#siwc");
  await expect(page.getByText("A Cubid Passport session is required.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Load preferences" })).toHaveCount(0);
  expect((await post({ operation: "ensure-user" })).status()).toBe(401);
  const panel = page.locator("#siwc");
  const signIn = async () => {
    await panel.getByRole("button", { name: "Sign in with Cubid", exact: true }).click();
    await page.getByRole("link", { name: "Approve test sign-in" }).click();
    await expect(panel.getByRole("status")).toHaveText("Successfully signed in");
  };
  await signIn();
  expect((await post({ operation: "score" })).status()).toBe(409);
  const resolved = await post({ operation: "ensure-user" });
  expect(resolved.ok()).toBe(true);
  const result = (await resolved.json()).result;
  expect(result.userId).toBe("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
  const score = await post({ operation: "score" });
  expect((await score.json()).result.cubidScore).toBe(72);
  expect((await (await post({ operation: "identity" })).json()).result.stampDetails).toEqual([]);
  expect((await (await post({ operation: "stamps" })).json()).result.stamps).toEqual([]);
  expect((await (await post({ operation: "recovery-status" })).json()).result.status).toBe("active");
  expect((await (await post({ operation: "start-recovery-release" })).json()).result.recoverySessionId)
    .toBe("rw_release_fixture");
  expect((await post({ operation: "score", userId: "other-user" })).status()).toBe(400);
  expect((await post({ operation: "ensure-user", email: "other@example.test" })).status()).toBe(400);
  await panel.getByRole("button", { name: "Clear starter session" }).click();
  await expect(panel.getByRole("status")).toHaveText("Not signed in yet");
  await signIn();
  await page.getByRole("button", { name: "Resolve test user" }).click();
  await expect(page.getByLabel("Cubid app-scoped user id")).toHaveValue(result.userId);
  await expect(page.getByRole("link", { name: "Open Cubid account merge" }))
    .toHaveAttribute("href", "https://login.cubid.me/merge?credential_type=email");
  await expect(page.getByText("private-other-account@example.test")).toHaveCount(0);
});

test("completes PKCE, verifies signed claims, and refreshes and clears the starter session", async ({
  page,
}) => {
  await page.goto("/#siwc");
  const panel = page.locator("#siwc");
  await expect(panel.getByRole("status")).toHaveText("Not signed in yet");
  await panel
    .getByRole("button", { name: "Sign in with Cubid", exact: true })
    .click();
  await page.getByRole("link", { name: "Approve test sign-in" }).click();
  await expect(page).toHaveURL("http://127.0.0.1:4301/#siwc");
  await expect(panel.getByRole("status")).toHaveText("Successfully signed in");
  await expect(
    panel.getByText("Verify ID token using issuer signing keys"),
  ).toBeVisible();
  await expect(panel).not.toContainText(
    /private-fixture@example\.test|fixture-access-token|Private Fixture/,
  );
  await page.reload();
  await expect(panel.getByRole("status")).toHaveText("Successfully signed in");
  const refreshed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/cubid/siwc/session",
  );
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  expect((await refreshed).ok()).toBe(true);
  await panel.getByRole("button", { name: "Clear starter session" }).click();
  await expect(panel.getByRole("status")).toHaveText("Not signed in yet");
});

test("rejects a token with a tampered signature", async ({ page }) => {
  await page.goto("/#siwc");
  const panel = page.locator("#siwc");
  await panel.getByRole("button", { name: "Force consent" }).click();
  await page.getByRole("link", { name: "Approve test sign-in" }).click();
  await expect(panel).toContainText("invalid_id_token_signature");
  await expect(panel.getByRole("status")).toHaveText("Not signed in yet");
  expect(new URL(page.url()).searchParams.has("siwc_error")).toBe(false);
});

test("refreshes the displayed session at expiry", async ({ page }) => {
  await page.goto("/#siwc");
  const panel = page.locator("#siwc");
  await panel.getByRole("button", { name: "Force login" }).click();
  await page.getByRole("link", { name: "Approve test sign-in" }).click();
  await expect(panel.getByRole("status")).toHaveText("Successfully signed in");
  await expect(panel.getByRole("status")).toHaveText("Not signed in yet", {
    timeout: 12_000,
  });
});

test("shows the failed start trace without unsafe response details", async ({
  page,
}) => {
  await page.route("**/api/cubid/siwc/start?**", (route) =>
    route.fulfill({
      status: 500,
      json: {
        error: "missing_config",
        missing: ["CUBID_SIWC_CLIENT_ID"],
        details: "private-fixture-error",
      },
    }),
  );
  await page.goto("/#siwc");
  const panel = page.locator("#siwc");
  await panel
    .getByRole("button", { name: "Sign in with Cubid", exact: true })
    .click();
  await expect(panel.getByText("Start authorization failed")).toBeVisible();
  await expect(panel).toContainText("missing_config");
  await expect(panel).not.toContainText("private-fixture-error");
  await expect(panel.getByRole("status")).toHaveText("Not signed in yet");
});
