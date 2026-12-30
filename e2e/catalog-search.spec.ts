import { expect, test } from "@playwright/test";

test("suggests lamps, materials and categories while typing in the shop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/shop");
  const search = page.getByRole("searchbox", { name: "Search lamps" });
  const suggestions = page.getByRole("list", { name: "Search suggestions" });

  await search.fill("for");
  await expect(
    suggestions.getByRole("link", { name: "Forma Lamp" }),
  ).toHaveAttribute("href", "/shop/forma");
  await search.fill("Lín");
  await expect(
    suggestions.getByRole("link", { name: "Linen Material", exact: true }),
  ).toHaveAttribute("href", "/shop?q=Linen");
  await search.fill("pendant lamp");
  await expect(
    suggestions.getByRole("link", { name: "Pendant lights Category" }),
  ).toBeVisible();
  await search.press("Enter");
  await expect(page).toHaveURL(/\/shop\?q=pendant\+lamp/);
  await expect(
    page.getByRole("heading", { name: "Halo", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".product-card")).toHaveCount(1);
});

test("offers typo recovery, browse suggestions and a way around restrictive filters", async ({
  page,
}) => {
  await page.goto("/shop?q=Fomra");
  const suggested = page.getByRole("navigation", {
    name: "Suggested searches",
  });
  await expect(page.getByText("No lamps match “Fomra”.")).toBeVisible();
  await expect(
    suggested.getByRole("link", { name: "Forma Lamp" }),
  ).toHaveAttribute("href", "/shop/forma");

  await page.goto("/shop?q=xyzq");
  await expect(
    suggested.getByRole("link", { name: /Category$/ }).first(),
  ).toBeVisible();
  await expect(
    suggested.getByRole("link", { name: /Material$/ }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Browse all lamps" }),
  ).toBeVisible();
  await suggested.getByRole("link", { name: /Material$/ }).first().click();
  await expect(page.locator(".product-card").first()).toBeVisible();

  await page.goto("/shop?category=floor&q=Forma");
  await expect(page.locator(".product-card")).toHaveCount(0);
  await page
    .getByRole("link", { name: "Search all lamps for “Forma”" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Forma", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".product-card")).toHaveCount(1);
});
