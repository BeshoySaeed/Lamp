import { expect, test } from "@playwright/test";

test("lighting guides connect practical advice to the catalog and Inspiration", async ({
  page,
  request,
}) => {
  const guides = [
    [
      "lighting-a-reading-corner",
      "reading",
      "A corner for reading",
      ["Forma", "Still"],
    ],
    ["lighting-a-dining-table", "dining", "Light over the table", ["Halo"]],
    ["lighting-a-hallway", "hallway", "A softer welcome", ["Trace", "Axis"]],
  ] as const;

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  const sitemapXml = await sitemap.text();

  for (const [slug, sample, scene, lamps] of guides) {
    await page.goto("/journal");
    await expect(
      page.getByRole("heading", { name: "Lighting guides" }),
    ).toBeVisible();
    const path = "/journal/" + slug;
    await page.locator(`main a[href="${path}"]`).click();
    await expect(page).toHaveURL(path);
    await expect(page.locator("article section h2")).toHaveCount(3);
    expect(sitemapXml).toContain(path + "</loc>");

    const related = page.getByRole("complementary", {
      name: "Lamps for this space",
    });
    for (const lamp of lamps) {
      await expect(
        related.getByRole("link", { name: "View " + lamp }),
      ).toHaveAttribute("href", "/shop/" + lamp.toLowerCase());
    }
    const example = related.getByRole("link", { name: /see the .* example/i });
    await expect(example).toHaveAttribute("href", "/inspiration#" + sample);
    await example.click();
    await expect(page).toHaveURL("/inspiration#" + sample);
    await expect(page.getByRole("region", { name: scene })).toHaveAttribute(
      "id",
      sample,
    );
  }

  await page.goto("/journal");
  await expect(
    page.getByRole("heading", { name: "More from the Journal" }),
  ).toBeVisible();
  await page.locator('main a[href="/journal/layers-of-light"]').click();
  await expect(page.locator("article .prose p").first()).toBeVisible();
});
