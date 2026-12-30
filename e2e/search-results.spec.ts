import { expect, test } from "@playwright/test";

test("storefront search filters by type and offers recovery for empty results", async ({
  page,
}) => {
  await page.goto("/search?q=reading+corner");
  const types = page.getByRole("navigation", { name: "Search result type" });
  const collection = page.getByRole("link", {
    name: "Reading corner Collection",
    exact: true,
  });
  const guide = page.getByRole("link", {
    name: "How to light a reading corner Journal guide",
    exact: true,
  });
  await expect(collection).toBeVisible();
  await expect(guide).toBeVisible();

  await types.getByRole("link", { name: "Collections" }).click();
  await expect(page).toHaveURL(/q=reading\+corner&type=collections$/);
  await expect(
    types.getByRole("link", { name: "Collections" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(collection).toBeVisible();
  await expect(guide).toHaveCount(0);

  await types.getByRole("link", { name: "Journal guides" }).click();
  await expect(guide).toBeVisible();
  await expect(collection).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Search storefront" });
  await search.fill("Halo");
  await search.press("Enter");
  await expect(page).toHaveURL(/[?&]type=guides(?:&|$)/);
  await expect(page.getByText("No Journal guides match “Halo”.")).toBeVisible();
  await page.getByRole("link", { name: "Search all types for “Halo”" }).click();
  await types.getByRole("link", { name: "Lamps" }).click();
  await expect(page).toHaveURL(/type=lamps$/);
  await expect(page.getByRole("link", { name: "View Halo" })).toBeVisible();

  await page.goto("/search?q=Fomra");
  await expect(
    page
      .getByRole("navigation", { name: "Suggested searches" })
      .getByRole("link", { name: /Forma/ }),
  ).toHaveAttribute("href", "/shop/forma");
  await page.goto("/search?q=zzzxxy");
  const browse = page.getByRole("navigation", { name: "Browse instead" });
  await expect(browse.getByRole("link")).toHaveText([
    "Browse lamps",
    "Browse collections",
    "Browse the Journal",
  ]);
});
