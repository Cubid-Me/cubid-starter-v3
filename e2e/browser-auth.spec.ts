import { expect, test } from "@playwright/test";

test("React SDK completes PKCE through the restricted public transport without issuer CORS", async ({ page }) => {
  const directProtocolCalls: string[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin === "http://127.0.0.1:4302" &&
      ["/.well-known/openid-configuration", "/token", "/jwks", "/userinfo"].includes(url.pathname)) directProtocolCalls.push(url.pathname);
  });
  await page.goto("/#browser-demo");
  await page.getByRole("button", { name: "Browser sign-in with Cubid", exact: true }).click();
  await page.getByRole("link", { name: "Approve test sign-in" }).click();
  await expect(page.getByRole("heading", { name: "Cubid sign-in complete", exact: true })).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
  await page.getByRole("link", { name: "Back to starter", exact: true }).click();
  const browser = page.locator("#browser-demo");
  await expect(browser).toContainText('"accessTokenPresent": true');
  await expect(browser).toContainText('"identityClaimsPresent": true');
  await expect(browser).toContainText('"userInfoPresent": true');
  await expect(page.locator("#siwc").getByRole("status")).toHaveText("Not signed in yet");
  await expect(browser).not.toContainText("fixture-access-token-not-for-display");
  expect(directProtocolCalls).toEqual([]);
  await page.reload();
  await expect(browser.getByRole("button", { name: "Clear browser session", exact: true })).toBeVisible();
  await browser.getByRole("button", { name: "Clear browser session", exact: true }).click();
  await expect(browser.getByRole("button", { name: "Browser sign-in with Cubid", exact: true })).toBeVisible();
  expect(new URL(page.url()).origin).toBe("http://127.0.0.1:4301");
});

test("invalid browser callbacks show a safe error and a recovery link", async ({ page }) => {
  await page.goto("/auth/callback?code=private-unused-code&state=private-unused-state");
  await expect(page.getByRole("heading", { name: "Cubid sign-in failed", exact: true })).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toContainText("missing_transaction");
  await expect(page.locator("main").getByRole("alert")).not.toContainText("private-unused");
  await expect(page.getByRole("link", { name: "Back to starter", exact: true })).toHaveAttribute("href", "/#browser-demo");
  expect(new URL(page.url()).search).toBe("");
});

test("browser launch failures show safe diagnostics instead of a status-only error", async ({ page }) => {
  await page.route("**/api/cubid/browser-oidc", route => route.fulfill({
    status: 502, json: { error: "oidc_transport_unavailable", internal: "private-upstream-details" },
  }));
  await page.goto("/#browser-demo");
  await page.getByRole("button", { name: "Browser sign-in with Cubid", exact: true }).click();
  await expect(page.locator("#browser-demo").getByRole("alert")).toContainText("discovery_request_failed");
  await expect(page.locator("#browser-demo").getByRole("alert")).not.toContainText("private-upstream-details");
});
