import { test, expect } from "@playwright/test";

test("supervisor can review the live queue, automation, and service settings", async ({
  page,
}) => {
  await page.goto("/login?role=SUPERVISOR&next=%2Fsupervisor");

  await page.getByLabel("Email address").fill("meron@yeroomind.test");
  await page.getByLabel("Password").fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/supervisor/);
  await expect(
    page.getByRole("heading", { name: "Live queue" }),
  ).toBeVisible();
  await expect(page.getByText("Tokens issued")).toBeVisible();
  await expect(page.getByText("Queue automation")).toBeVisible();
  await expect(page.getByText("Center announcements")).toBeVisible();
  await expect(page.getByText("New Biometric Enrollment").first()).toBeVisible();
  await expect(page.getByText("Automation on")).toBeVisible();

  await page.getByLabel("Center announcements").fill("Bring original Kebele ID.");
  await page.getByRole("button", { name: "Publish notice" }).click();
  await expect(page.getByText("Center announcement updated.")).toBeVisible();

  await page.getByRole("button", { name: "Services", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Services" })).toBeVisible();
  await expect(page.getByText("New Biometric Enrollment")).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Activity log" }),
  ).toBeVisible();
});
