import { expect, test } from "@playwright/test";

test("header search suggests live lamps, room collections and Journal guides", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Search lighting" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Search lighting" });
  const query = dialog.getByRole("searchbox", { name: "Search query" });
  const results = dialog.getByRole("list", { name: "Search suggestions" });
  await expect(query).toBeFocused();
  await query.fill("For");
  await expect(
    results.getByRole("link", { name: "Forma Lamp", exact: true }),
  ).toHaveAttribute("href", "/shop/forma");
  await query.fill("reading cor");
  await expect(
    results.getByRole("link", {
      name: "Reading corner Collection",
      exact: true,
    }),
  ).toHaveAttribute("href", "/collections/room/reading");
  await expect(
    results.getByRole("link", {
      name: /How to light a reading corner Journal guide/,
    }),
  ).toHaveAttribute("href", "/journal/lighting-a-reading-corner");
  await query.fill("zzzxxy");
  await expect(dialog.getByRole("status")).toContainText(
    "No suggestions match",
  );
  await expect(
    dialog.getByRole("navigation", { name: "Browse instead" }),
  ).toBeVisible();
  await query.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await query.fill("reading corner");
  await query.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=reading\+corner$/);
  await expect(
    page.getByRole("heading", { name: "Collections and Journal" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: /How to light a reading corner Journal guide/,
    }),
  ).toBeVisible();
  await trigger.click();
  await query.fill("Halo");
  await results.getByRole("link", { name: "Halo Lamp", exact: true }).click();
  await expect(page).toHaveURL(/\/shop\/halo$/);
  await expect(dialog).toBeHidden();
});
