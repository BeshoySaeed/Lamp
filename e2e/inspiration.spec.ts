import { expect, test } from "@playwright/test";

test("three room stories link all five lamps and open the matching sample preview", async ({
  page,
}) => {
  await page.goto("/inspiration");
  const rooms = [
    ["A corner for reading", "reading", ["Forma", "Still"]],
    ["Light over the table", "dining", ["Halo"]],
    ["A softer welcome", "hallway", ["Trace", "Axis"]],
  ] as const;
  for (const [title, sample, names] of rooms) {
    const room = page.getByRole("region", { name: title });
    await expect(room).toBeVisible();
    for (const name of names) {
      const slug = name.toLowerCase();
      await expect(
        room.getByRole("link", { name: "View " + name }),
      ).toHaveAttribute("href", "/shop/" + slug);
      const href = await room
        .getByRole("link", { name: "Room Preview for " + name })
        .getAttribute("href");
      const url = new URL(href!, page.url());
      expect(url.pathname).toBe("/room-preview");
      expect(url.searchParams.get("lamp")).toBe(slug);
      expect(url.searchParams.get("sample")).toBe(sample);
    }
  }
  await page
    .getByRole("navigation", { name: "Shop by room" })
    .getByRole("link", { name: "Dining table" })
    .click();
  await expect(page).toHaveURL(/#dining$/);
  await page.getByRole("link", { name: "Room Preview for Halo" }).click();
  await expect(
    page.getByRole("combobox", { name: "Starting lamp" }),
  ).toHaveValue("halo");
  await expect(
    page.getByRole("img", { name: /Oval walnut dining table/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit this build in Studio" }).click();
  await page
    .getByRole("link", { name: "Preview this build in your room" })
    .click();
  await expect(
    page.getByRole("img", { name: /Oval walnut dining table/ }),
  ).toBeVisible();
});
