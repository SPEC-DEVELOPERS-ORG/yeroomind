import { expect, test, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("#staff-email").fill(email);
  await page.locator("#staff-password").fill(password);
  await page.getByRole("button", { name: /Sign in/i }).click();
}

test.describe("Dashboard — Role-Based Portals & Workflows", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
  });

  test("routes each staff role to its assigned portal on sign-in", async ({ page }) => {
    await loginAs(page, "admin@yeroomind.gov.et", "Admin@123");
    await expect(page).toHaveURL(/\/admin$/);

    await page.getByRole("button", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await loginAs(page, "manager@yeroomind.gov.et", "Manager@123");
    await expect(page).toHaveURL(/\/manager$/);

    await page.getByRole("button", { name: /Sign out/i }).click();
    await loginAs(page, "supervisor@yeroomind.gov.et", "Supervisor@123");
    await expect(page).toHaveURL(/\/supervisor$/);

    await page.getByRole("button", { name: /Sign out/i }).click();
    await loginAs(page, "officer@yeroomind.gov.et", "Officer@123");
    await expect(page).toHaveURL(/\/officer$/);
  });

  test("Office Manager can switch across Staff, Services, and Booths tabs", async ({ page }) => {
    await loginAs(page, "manager@yeroomind.gov.et", "Manager@123");
    await expect(page).toHaveURL(/\/manager$/);

    await expect(page.getByRole("button", { name: /^Staff \(/i })).toBeVisible();
    await page.getByRole("button", { name: /^Services \(/i }).click();
    await expect(page.getByText(/New Biometric Enrollment/i)).toBeVisible();

    await page.getByRole("button", { name: /^Booths & Desks \(/i }).click();
    await expect(page.getByText(/Booth 01|Pickup Desk/i).first()).toBeVisible();
  });

  test("Supervisor can jump to Service requests and approve REQ-001", async ({ page }) => {
    await loginAs(page, "supervisor@yeroomind.gov.et", "Supervisor@123");
    await expect(page).toHaveURL(/\/supervisor$/);

    await page.getByRole("button", { name: /Pending/i }).first().click();
    await expect(page.getByText("REQ-001")).toBeVisible();
    await expect(page.getByText("Selamawit Bekele")).toBeVisible();

    await page.getByRole("button", { name: /Approve/i }).first().click();
    await expect(page.getByText(/Ticket 1/i).first()).toBeVisible();
  });

  test("Booth Officer can call next citizen, recall, start, and complete service", async ({
    page,
  }) => {
    await loginAs(page, "officer@yeroomind.gov.et", "Officer@123");
    await expect(page).toHaveURL(/\/officer$/);

    const callNextBtn = page.getByRole("button", { name: /Call Next Citizen/i });
    await expect(callNextBtn).toBeVisible();
    await callNextBtn.click();

    await expect(page.getByRole("button", { name: /Start Service/i })).toBeVisible();
    await page.getByRole("button", { name: /Recall/i }).click();
    await page.getByRole("button", { name: /Start Service/i }).click();

    const completeBtn = page.getByRole("button", {
      name: /Complete Service|Complete ID Delivery/i,
    });
    await expect(completeBtn).toBeVisible();
    await completeBtn.click();

    await expect(page.getByRole("button", { name: /Call Next Citizen/i })).toBeVisible();
  });
});
