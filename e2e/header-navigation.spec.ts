import { expect, test } from "@playwright/test";

test("desktop and mobile give the four main destinations the same order", async ({
  page,
}) => {
  const destinations = [
    ["Shop", "/shop"],
    ["Collections", "/collections"],
    ["Lamp Studio", "/studio"],
    ["Room Preview", "/room-preview"],
  ] as const;
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/collections");

  const desktop = page.getByRole("navigation", {
    name: "Primary",
    exact: true,
  });
  await expect(desktop.getByRole("link")).toHaveText(
    destinations.map(([label]) => label),
  );
  for (const [label, href] of destinations) {
    await expect(desktop.getByRole("link", { name: label })).toHaveAttribute(
      "href",
      href,
    );
  }
  await expect(
    desktop.getByRole("link", { name: "Collections" }),
  ).toHaveAttribute("aria-current", "page");

  await page.setViewportSize({ width: 390, height: 800 });
  await expect(desktop).toBeHidden();
  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Explore Vesper" });
  const mobile = dialog.getByRole("navigation", { name: "Mobile navigation" });
  await expect(mobile.getByRole("link")).toHaveText([
    ...destinations.map(([label]) => label),
    "Inspiration",
    "Account",
  ]);
  for (const [label, href] of destinations) {
    await expect(mobile.getByRole("link", { name: label })).toHaveAttribute(
      "href",
      href,
    );
  }
  await expect(
    mobile.getByRole("link", { name: "Collections" }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await mobile.getByRole("link", { name: "Room Preview" }).click();
  await expect(page).toHaveURL(/\/room-preview$/);
  await expect(dialog).toBeHidden();
});
