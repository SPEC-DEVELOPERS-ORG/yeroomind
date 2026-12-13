import { test, expect } from "@playwright/test";

test("unknown center shows a recoverable unavailable state", async ({ page }) => {
  await page.goto("/c/UNKNOWN-DEMO-CENTER");

  await expect(
    page.getByRole("heading", { name: "Enrollment center unavailable" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("ticket link without stored access offers a way back to the center", async ({
  page,
}) => {
  await page.goto("/ticket/missing-demo-ticket");

  await expect(
    page.getByRole("heading", { name: "Ticket unavailable" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to center" }).click();
  await expect(page).toHaveURL(/\/c\/JM-NID-01$/);
});

test("reset demo clears ticket credentials and restores default queue", async ({
  page,
}) => {
  await page.goto("/c/JM-NID-01");

  await page.evaluate(() => {
    const ticket = JSON.stringify({
      tokenId: "demo-ticket",
      accessSecret: "demo-only-secret",
      tokenCode: "DEMO-001",
    });
    sessionStorage.setItem("yeroomind-ticket", ticket);
    localStorage.setItem("yeroomind-ticket", ticket);
  });

  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page).toHaveURL(/\/c\/JM-NID-01$/);
  await expect(
    page.getByRole("button", { name: /New biometric enrollment/i }),
  ).toBeVisible();

  const storage = await page.evaluate(() => ({
    sessionTicket: sessionStorage.getItem("yeroomind-ticket"),
    localTicket: localStorage.getItem("yeroomind-ticket"),
  }));
  expect(storage).toEqual({
    sessionTicket: null,
    localTicket: null,
  });
});
