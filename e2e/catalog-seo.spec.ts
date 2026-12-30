import { expect, test } from "@playwright/test";

const lamps = [
  ["forma", "Forma Table Lamp", "280.00"],
  ["still", "Still Floor Lamp", "460.00"],
  ["halo", "Halo Pendant Light", "340.00"],
  ["trace", "Trace Wall Light", "220.00"],
  ["axis", "Axis Architectural Lamp", "390.00"],
] as const;

test("publishes canonical metadata and a product schema for each of the five lamps", async ({
  page,
  request,
}) => {
  await page.goto("/shop");
  await expect(page).toHaveTitle(
    "Modular Lamps & Architectural Lighting | Vesper",
  );
  const canonical = await page
    .locator('link[rel="canonical"]')
    .getAttribute("href");
  expect(canonical).toBeTruthy();
  const origin = process.env.TEST_PUBLIC_ORIGIN ?? new URL(canonical!).origin;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    origin + "/shop",
  );
  const itemList = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((nodes) =>
      nodes
        .map((node) => JSON.parse(node.textContent ?? "{}"))
        .find((data) => data["@type"] === "ItemList"),
    );
  expect(
    itemList.itemListElement.map((item: { url: string }) => item.url),
  ).toEqual(
    expect.arrayContaining(lamps.map(([slug]) => origin + "/shop/" + slug)),
  );

  await page.goto("/shop?category=table");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    origin + "/shop",
  );
  await page.goto("/shop?utm_source=journal");
  await expect(
    page.locator('meta[name="robots"][content*="noindex"]'),
  ).toHaveCount(0);

  for (const [slug, title, price] of lamps) {
    const url = origin + "/shop/" + slug;
    await page.goto("/shop/" + slug);
    await expect(page).toHaveTitle(title + " | Vesper");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      url,
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      "content",
      title + " | Vesper",
    );
    const data = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((nodes) =>
        nodes
          .map((node) => JSON.parse(node.textContent ?? "{}"))
          .find((schema) => schema["@type"] === "Product"),
      );
    expect(data).toMatchObject({
      "@id": url + "#product",
      url,
      name: title,
      sku: slug,
      offers: {
        url,
        price,
        priceCurrency: "EGP",
        availability: "https://schema.org/InStock",
      },
    });
    expect(data.description).toBeTruthy();
    expect(data.image.length).toBeGreaterThan(0);
    expect(new Set(data.image).size).toBe(data.image.length);
    for (const image of data.image) {
      const asset = new URL(image);
      expect(asset.origin).toBe(origin);
      expect(
        (await request.get(asset.pathname + asset.search)).ok(),
      ).toBeTruthy();
    }
  }
});

test("sitemap links to canonical catalog pages and omits empty and private routes", async ({
  request,
}) => {
  const [sitemap, robots] = await Promise.all([
    request.get("/sitemap.xml"),
    request.get("/robots.txt"),
  ]);
  expect(sitemap.ok()).toBeTruthy();
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const xml = await sitemap.text();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (entry) => entry[1],
  );
  expect(locations.length).toBeGreaterThan(0);
  const origin = process.env.TEST_PUBLIC_ORIGIN ?? new URL(locations[0]).origin;
  expect(locations).toEqual(
    expect.arrayContaining(
      [
        "/shop",
        "/category/table",
        ...lamps.map(([slug]) => "/shop/" + slug),
      ].map((route) => origin + route),
    ),
  );
  expect(locations).not.toContain(origin + "/category/chandelier");
  expect(
    locations.every((url) => {
      const parsed = new URL(url);
      return (
        parsed.origin === origin &&
        !parsed.search &&
        !/^\/(?:account|admin|api|cart|checkout|search|wishlist)(?:\/|$)/.test(
          parsed.pathname,
        )
      );
    }),
  ).toBe(true);
  expect(new Set(locations).size).toBe(locations.length);
  expect(await robots.text()).toContain("Sitemap: " + origin + "/sitemap.xml");
});
