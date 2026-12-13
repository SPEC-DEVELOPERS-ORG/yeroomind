import { test, expect } from "@playwright/test";

test("citizen can switch centers, verify checklist, join queue, reschedule, and leave", async ({
  page,
}) => {
  await page.goto("/c/JM-NID-01");

  // Switch center via top navbar selector
  await page.getByLabel("Select enrollment center").selectOption("AA-NID-02");
  await expect(page).toHaveURL(/\/c\/AA-NID-02$/);
  await page.getByLabel("Select enrollment center").selectOption("JM-NID-01");
  await expect(page).toHaveURL(/\/c\/JM-NID-01$/);

  await page.getByRole("button", { name: /New biometric enrollment/i }).click();
  await expect(
    page.getByRole("heading", { name: "New biometric enrollment" }),
  ).toBeVisible();

  await page
    .getByRole("checkbox", { name: /Existing ID/i })
    .check();
  await page.getByRole("checkbox", { name: /Birth certificate/i }).check();
  await page.getByRole("checkbox", { name: /Residency proof/i }).check();

  await page.getByLabel("Full name").fill("Merera Taddesa");
  await page.getByLabel("Phone number").fill("+251 912 345 4821");
  await page.getByRole("button", { name: "Confirm and join virtual line" }).click();

  await expect(page).toHaveURL(/\/ticket\/token-nid-042/);
  await expect(page.getByRole("heading", { name: "NID-042" })).toBeVisible();
  await expect(page.getByText("Applicants ahead")).toBeVisible();
  await expect(page.getByText("Multi-booth estimated wait")).toBeVisible();
  await expect(page.getByRole("progressbar")).toBeVisible();

  // Persist across reload
  await page.reload();
  await expect(page.getByRole("heading", { name: "NID-042" })).toBeVisible();

  // Pre-visit document checklist persists per ticket
  const birthCert = page.getByRole("checkbox", { name: /Birth certificate/i });
  await birthCert.check();
  await expect(birthCert).toBeChecked();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: /Birth certificate/i }),
  ).toBeChecked();

  // Reschedule virtual line
  await page.getByRole("button", { name: "Reschedule later" }).click();
  await expect(page.getByRole("heading", { name: "NID-042" })).toBeVisible();

  // Leave virtual line via inline confirmation
  await page.getByRole("button", { name: "Leave virtual line" }).click();
  await page.getByRole("button", { name: "Yes, leave line" }).click();
  await expect(page.getByText("Left virtual line").first()).toBeVisible();
});
