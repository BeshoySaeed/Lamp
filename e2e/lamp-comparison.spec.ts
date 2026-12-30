import { expect, test } from "@playwright/test";

test("compares all five lamps on mobile even when the shop is filtered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shop?category=table");
  await expect(page.getByText("1 lamp", { exact: true })).toBeVisible();
  await page.getByText("Compare lamps", { exact: true }).click();

  const table = page.getByRole("table", {
    name: "Compare Vesper lamps side by side",
  });
  await expect(table).toBeVisible();
  for (const name of ["Forma", "Still", "Halo", "Trace", "Axis"]) {
    await expect(
      table.getByRole("columnheader", { name: new RegExp(name) }),
    ).toBeVisible();
  }
  for (const name of [
    "Standard price",
    "Dimensions",
    "Standard finish",
    "Where it fits",
  ]) {
    await expect(table.getByRole("rowheader", { name })).toBeVisible();
  }
  await expect(table.getByText("EGP 280", { exact: true })).toBeVisible();
  await expect(table.getByText("Burnt umber", { exact: true })).toBeVisible();
  await expect(
    table.getByText("Above a dining table", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  const region = page.getByRole("region", {
    name: "Scrollable lamp comparison",
  });
  await page.keyboard.press("Tab");
  await expect(region).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => region.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  await table.getByRole("link", { name: "Axis" }).click();
  await expect(
    page.getByRole("heading", { name: "Axis", level: 1 }),
  ).toBeVisible();
});
