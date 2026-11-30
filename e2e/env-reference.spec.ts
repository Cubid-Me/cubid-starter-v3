import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`env guide is usable at ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const panel = page.getByRole("region", { name: "Cubid env reference" });
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.getByRole("link", { name: "Developer dashboard" }))
      .toHaveAttribute("href", "https://www.cubid.me/dashboard.html");
    await expect(panel).toContainText("CUBID_DAPP_ID");
    await expect(panel).toContainText("https://id.cubid.me");
    await expect(panel).toContainText("https://passport.cubid.me");
    await expect(panel).not.toContainText("NEXT_PUBLIC_CUBID_APP_ID");
    await expect(panel.getByText("CUBID_DEMO_SUBJECT / CUBID_DEMO_EMAIL", { exact: true })).toBeHidden();
    await panel.getByText("Protected fixtures and webhooks", { exact: true }).click();
    await expect(panel.getByText("CUBID_DEMO_SUBJECT / CUBID_DEMO_EMAIL", { exact: true })).toBeVisible();
    await panel.getByText("Advanced and existing overrides", { exact: true }).click();
    await expect(panel).toContainText("production-only value does not configure local or preview");
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await panel.screenshot({ path: testInfo.outputPath(`env-panel-${viewport.width}.png`) });
  });
}
