import { test, expect } from "@playwright/test";

test("public display shows called tickets and keeps applicant data private", async ({
  page,
}) => {
  await page.goto("/display/JM-NID-01");

  await expect(
    page.getByRole("heading", {
      name: "Jimma National ID Enrollment Center",
    }),
  ).toBeVisible();
  await expect(page.getByText("Public queue display")).toBeVisible();
  await expect(page.getByText("Now serving").first()).toBeVisible();
  await expect(page.getByText("NID-040").first()).toBeVisible();
  await expect(page.getByText("Merera Taddesa")).toHaveCount(0);
  await expect(page.getByText("Demo applicant")).toHaveCount(0);
  await expect(page.getByText("Automation on")).toBeVisible();
});

test("public display fits a laptop screen and distinguishes service states", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/display/JM-NID-01");

  const boards = page.locator("article[data-service]");
  await expect(boards).toHaveCount(4);

  await expect(
    page.locator('article[data-service="service-rep"]'),
  ).toHaveAttribute("data-status", "PAUSED");
  await expect(
    page.locator('article[data-service="service-nid"]'),
  ).toHaveAttribute("data-status", "OPEN");
  await expect(page.getByText("Service paused")).toBeVisible();

  const layout = await page.evaluate(() => {
    const doc = document.documentElement;
    const cards = [...document.querySelectorAll("article[data-service]")].map(
      (card) => card.getBoundingClientRect(),
    );
    return {
      scrollHeight: doc.scrollHeight,
      clientHeight: doc.clientHeight,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      cardHeights: cards.map((rect) => Math.round(rect.height)),
      cardWidths: cards.map((rect) => Math.round(rect.width)),
    };
  });

  expect(layout.scrollHeight).toBeLessThanOrEqual(layout.clientHeight);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);
  expect(new Set(layout.cardHeights).size).toBe(1);
  expect(new Set(layout.cardWidths).size).toBe(1);
});
