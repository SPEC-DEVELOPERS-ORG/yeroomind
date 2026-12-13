import { test, expect } from "@playwright/test";

test("automation calls the next waiting applicant when a booth frees up", async ({
  page,
}) => {
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/login?role=SUPERVISOR&next=%2Fsupervisor");
  await page.getByLabel("Email address").fill("meron@yeroomind.test");
  await page.getByLabel("Password").fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(
    page.getByRole("heading", { name: "Live queue" }),
  ).toBeVisible();

  const currentCall = page.locator('[data-token="NID-040"]');
  await expect(currentCall).toBeVisible();
  await currentCall.getByRole("button", { name: "Start service" }).click();
  await expect(
    currentCall.getByRole("button", { name: "Complete" }),
  ).toBeVisible();

  await currentCall.getByRole("button", { name: "Complete" }).click();

  await expect(page.getByText("Ticket called · NID-041")).toBeVisible();
  await expect(page.locator('[data-token="NID-041"]')).toBeVisible();
});

test("the no-show timeout never auto-completes a called ticket", async ({
  page,
}) => {
  await page.goto("/login?role=SUPERVISOR&next=%2Fsupervisor");
  await page.getByLabel("Email address").fill("meron@yeroomind.test");
  await page.getByLabel("Password").fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(
    page.getByRole("heading", { name: "Live queue" }),
  ).toBeVisible();

  await page.waitForFunction(
    () => localStorage.getItem("yeroomind-queue-state-v2") !== null,
  );

  await page.evaluate(() => {
    const key = "yeroomind-queue-state-v2";
    const state = JSON.parse(localStorage.getItem(key) as string);
    const called = state.tokens.find(
      (token: { status: string }) => token.status === "CALLED",
    );
    if (!called) throw new Error("Expected a called ticket in the demo state.");
    called.calledAt = new Date(Date.now() - 5 * 60_000).toISOString();
    state.config.responseTimeoutSeconds = 30;
    state.version += 1;
    localStorage.setItem(key, JSON.stringify(state));
  });

  await page.reload();

  await expect(page.getByText("Marked no-show · NID-040")).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.locator('[data-token="NID-040"]')).toHaveCount(0);
});

test("supervisor can re-queue a no-show ticket", async ({ page }) => {
  await page.goto("/login?role=SUPERVISOR&next=%2Fsupervisor");
  await page.getByLabel("Email address").fill("meron@yeroomind.test");
  await page.getByLabel("Password").fill("demo-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(
    page.getByRole("heading", { name: "Live queue" }),
  ).toBeVisible();

  const noShow = page.locator('[data-exception="NID-022"]');
  await expect(noShow).toBeVisible();
  await noShow.getByRole("button", { name: "Re-queue" }).click();

  await expect(page.getByText("Ticket re-queued · NID-022")).toBeVisible();
});
