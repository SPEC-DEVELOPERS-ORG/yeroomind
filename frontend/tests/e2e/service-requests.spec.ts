import { expect, test } from "@playwright/test";

test.describe("Citizen Portal — Office Directory, Service Requests & Display", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
  });

  test("filters office directory and navigates to selected center", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /Select your service office/i }),
    ).toBeVisible();
    await expect(page.getByText("Jimma National ID Enrollment Center")).toBeVisible();

    const search = page.getByLabel("Search offices");
    await search.fill("Adama");
    await expect(page.getByText("Adama Regional Enrollment Center")).toBeVisible();
    await expect(page.getByText("Jimma National ID Enrollment Center")).toBeHidden();

    await search.fill("JM-NID-01");
    await page.getByRole("button", { name: /Jimma National ID Enrollment Center/i }).click();

    await expect(page).toHaveURL(/\/c\/JM-NID-01$/);
    await expect(page.getByText(/New biometric enrollment/i)).toBeVisible();
  });

  test("submits a PENDING service request and shows dual-visit tracker", async ({ page }) => {
    await page.goto("/c/JM-NID-01/services/service-nid");

    await expect(
      page.getByRole("heading", { name: /New biometric enrollment/i }),
    ).toBeVisible();

    const checkboxes = page.getByRole("checkbox");
    const count = await checkboxes.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      await checkboxes.nth(i).check();
    }

    await page.locator("#applicantName").fill("Bikila Tadesse");
    await page.locator("#phone").fill("+251911223399");
    await page.getByRole("button", { name: /Submit Service Request/i }).click();

    await expect(page).toHaveURL(/\/request\/req-\d+$/);
    await expect(page.getByText("Awaiting Staff Review & Approval")).toBeVisible();
    await expect(page.getByText("Pending approval")).toBeVisible();
    await expect(page.getByText("Issued when ID is ready")).toBeVisible();
    await expect(page.getByRole("region", { name: "Status audit history" })).toBeVisible();
    await expect(page.getByText("Turn Notifications (Ready & Come On)")).toBeVisible();
  });

  test("validates and tracks existing requests via RequestLookupCard", async ({ page }) => {
    await page.goto("/");

    const lookupSection = page.getByRole("region", {
      name: /Track an existing service request/i,
    });
    await expect(lookupSection).toBeVisible();

    // Empty submit shows inline validation
    await lookupSection.getByRole("button", { name: /Track Request/i }).click();
    await expect(
      lookupSection.getByRole("alert"),
    ).toContainText(/Enter your request code/i);

    // Mismatched phone digits shows safe error
    await page.locator("#lookup-request-code").fill("REQ-001");
    await page.locator("#lookup-phone-last4").fill("9999");
    await lookupSection.getByRole("button", { name: /Track Request/i }).click();
    await expect(
      lookupSection.getByRole("alert"),
    ).toContainText(/No service request matched/i);

    // Valid PENDING demo request
    await page.locator("#lookup-phone-last4").fill("3344");
    await lookupSection.getByRole("button", { name: /Track Request/i }).click();
    await expect(page).toHaveURL(/\/request\/req-001$/);
    await expect(page.getByText("REQ-001")).toBeVisible();
    await expect(page.getByText("Selamawit Bekele")).toBeVisible();

    // Returning to / shows Resume shortcut
    await page.goto("/");
    await expect(page.getByRole("button", { name: /Resume REQ-001/i })).toBeVisible();

    // Valid PREPARING demo request shows Preparing summary card
    await page.locator("#lookup-request-code").fill("REQ-002");
    await page.locator("#lookup-phone-last4").fill("5566");
    await page.getByRole("button", { name: /Track Request/i }).click();
    await expect(page).toHaveURL(/\/request\/req-002$/);
    await expect(page.getByText("Abebe Bikila")).toBeVisible();
    await expect(page.getByText(/Preparing/i).first()).toBeVisible();
  });

  test("renders split PublicDisplayPage layout and filters counters", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/display/JM-NID-01");

    await expect(page.getByRole("region", { name: /Now serving/i })).toBeVisible();
    await expect(page.getByRole("region", { name: /Recent calls/i })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Service Counters \(5\)/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Paused" }).click();
    await expect(
      page.getByRole("heading", { name: /Service Counters \(1\)/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: "All Counters" }).click();
    await expect(
      page.getByRole("heading", { name: /Service Counters \(5\)/i }),
    ).toBeVisible();
  });
});
