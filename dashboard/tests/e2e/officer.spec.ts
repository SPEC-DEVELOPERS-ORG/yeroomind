import { test, expect } from "@playwright/test";

test("retired officer URL routes to supervisor sign-in", async ({ page }) => {
  await page.goto("/officer");
  await expect(page).toHaveURL(/\/login\?role=SUPERVISOR/);
});
