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

test("staff login is accessible", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "YerooMind" })).toBeVisible();
  await expectAccessible(page);
});

test("supervisor dashboard is accessible", async ({ page }) => {
  await page.goto("/login?role=SUPERVISOR&next=%2Fsupervisor");
  await page.getByLabel("Email address").fill("meron@yeroomind.test");
  await page.getByLabel("Password").fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/supervisor/);
  await expectAccessible(page);
});
