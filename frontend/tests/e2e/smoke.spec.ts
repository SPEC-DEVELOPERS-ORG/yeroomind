import { test, expect } from "@playwright/test";

test("center page displays the enrollment center and live selector", async ({
  page,
}) => {
  await page.goto("/c/JM-NID-01");
  await expect(
    page.getByRole("heading", { name: /Skip the physical line/i }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Select enrollment center"),
  ).toHaveValue("JM-NID-01");
  await expect(
    page.getByRole("button", { name: /New biometric enrollment/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Pre-Visit Document Readiness Checklist",
    }),
  ).toBeVisible();
  await expect(
    page.locator("footer").getByRole("button", { name: "Reset demo" }),
  ).toBeVisible();
});
