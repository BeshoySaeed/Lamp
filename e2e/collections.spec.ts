import { expect, test } from "@playwright/test";

test("room collections connect the five lamps to matching scenes and guides", async ({
  page,
  request,
}) => {
  const rooms = [
    [
      "Reading corner",
      "reading",
      "lighting-a-reading-corner",
      ["Forma", "Still"],
    ],
    ["Dining table", "dining", "lighting-a-dining-table", ["Halo"]],
    ["Hallway", "hallway", "lighting-a-hallway", ["Trace", "Axis"]],
  ] as const;
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();

  for (const [label, sample, guide, lamps] of rooms) {
    await page.goto("/collections");
    await page.getByRole("link", { name: label, exact: true }).click();
    const path = "/collections/room/" + sample;
    await expect(page).toHaveURL(path);
    await expect(
      page.getByRole("heading", { name: label + " lighting", level: 1 }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Browse by room or use" })
        .getByRole("link", { name: label }),
    ).toHaveAttribute("aria-current", "page");
    expect(xml).toContain(path + "</loc>");
    await expect(page.locator(".product-card")).toHaveCount(lamps.length);
    for (const lamp of lamps) {
      await expect(
        page.getByRole("link", { name: "View " + lamp, exact: true }),
      ).toHaveAttribute("href", "/shop/" + lamp.toLowerCase());
    }
    const inspiration = page.getByRole("link", {
      name: "See the Inspiration example",
    });
    await expect(inspiration).toHaveAttribute("href", "/inspiration#" + sample);
    const journal = page.locator(`main a[href="/journal/${guide}"]`);
    await journal.click();
    await expect(page).toHaveURL("/journal/" + guide);
    await page.goBack();
    await inspiration.click();
    await expect(page).toHaveURL("/inspiration#" + sample);
    await expect(page.locator("section#" + sample)).toBeVisible();
  }

  await page.goto("/collections");
  await page
    .getByRole("link", { name: "A Study in Light", exact: true })
    .click();
  await expect(page).toHaveURL("/collections/study-in-light");
  await expect(page.locator(".product-card")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Apply filters" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Reading corner", exact: true }),
  ).toHaveAttribute("href", "/collections/room/reading");
  await expect(
    page.getByRole("link", { name: "How to light a reading corner" }),
  ).toHaveAttribute("href", "/journal/lighting-a-reading-corner");
  await expect(
    page.getByRole("link", { name: "How to light a hallway" }),
  ).toHaveCount(0);
  expect((await request.get("/collections/room/unknown")).status()).toBe(404);
});
