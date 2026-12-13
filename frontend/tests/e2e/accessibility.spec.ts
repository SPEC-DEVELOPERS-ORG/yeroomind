import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function expectAccessible(page: import("@playwright/test").Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
  expect(serious).toEqual([]);
}

test("citizen center is accessible on desktop (1440px)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/c/JM-NID-01");
  await expect(
    page.getByRole("heading", { name: /Skip the physical line/i }),
  ).toBeVisible();
  await expectAccessible(page);
});

test("citizen join page is accessible", async ({ page }) => {
  await page.goto("/c/JM-NID-01/services/service-nid");
  await expect(
    page.getByRole("heading", { name: "New biometric enrollment" }),
  ).toBeVisible();
  await expectAccessible(page);
});

test("citizen tracker page is accessible", async ({ page }) => {
  await page.goto("/c/JM-NID-01/services/service-nid");
  await page.getByRole("checkbox", { name: /Existing ID/i }).check();
  await page.getByRole("checkbox", { name: /Birth certificate/i }).check();
  await page.getByRole("checkbox", { name: /Residency proof/i }).check();
  await page.getByLabel("Full name").fill("Abebe Bikila");
  await page.getByLabel("Phone number").fill("+251 911 223 344");
  await page
    .getByRole("button", { name: "Confirm and join virtual line" })
    .click();

  await expect(page.getByRole("heading", { name: "NID-042" })).toBeVisible();
  await expectAccessible(page);
});

test("citizen center fits a 375px mobile viewport without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/c/JM-NID-01");

  await expect(
    page.getByRole("heading", { name: /Skip the physical line/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /New biometric enrollment/i }),
  ).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));

  expect(dimensions.documentWidth).toBeLessThanOrEqual(
    dimensions.viewportWidth,
  );
});
