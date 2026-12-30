import { expect, test, type APIRequestContext } from "@playwright/test";

type CatalogMarkup = {
  "@type"?: string;
  itemListElement?: { url: string }[];
  "@graph"?: { "@type": string }[];
};

function meta(html: string, name: string) {
  return html.match(
    new RegExp('<meta[^>]+name="' + name + '"[^>]+content="([^"]*)"'),
  )?.[1];
}

function canonical(html: string) {
  return html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/)?.[1];
}

function schemas(html: string): CatalogMarkup[] {
  return [
    ...html.matchAll(
      /<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs,
    ),
  ].map((match) => JSON.parse(match[1]));
}

async function crawl(request: APIRequestContext, path: string) {
  return request.get(path, {
    headers: { "User-Agent": "Googlebot" },
    maxRedirects: 0,
  });
}

test("every sitemap page responds with one crawlable canonical and metadata", async ({
  request,
}) => {
  test.setTimeout(120000);
  const sitemap = await crawl(request, "/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locations.length).toBeGreaterThan(10);
  expect(new Set(locations).size).toBe(locations.length);
  const sample =
    process.env.TEST_SEO_LARGE === "1" ? locations : locations.slice(0, 120);
  for (let start = 0; start < sample.length; start += 8) {
    await Promise.all(
      sample.slice(start, start + 8).map(async (url) => {
        const response = await crawl(request, new URL(url).pathname);
        const html = await response.text();
        expect(response.status(), url).toBe(200);
        expect(html.match(/<link\b[^>]*rel="canonical"/g), url).toHaveLength(1);
        expect(new URL(canonical(html) ?? "about:blank").href, url).toBe(url);
        expect(meta(html, "robots") ?? "", url).not.toContain("noindex");
        expect(response.headers()["x-robots-tag"] ?? "", url).not.toContain(
          "noindex",
        );
        expect(meta(html, "description"), url).toBeTruthy();
        expect(html, url).toMatch(/<title>[^<]+<\/title>/);
        schemas(html);
        await response.dispose();
      }),
    );
  }

  const home = await (await crawl(request, "/")).text();
  expect(schemas(home).flatMap((schema) => schema["@graph"] ?? [])).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ "@type": "Organization" }),
      expect.objectContaining({ "@type": "WebSite" }),
    ]),
  );
  for (const path of [
    "/search?q=lamp",
    "/shop?sort=price-desc",
    "/cart",
    "/account",
    "/checkout",
    "/wishlist",
  ]) {
    const response = await crawl(request, path);
    expect(meta(await response.text(), "robots"), path).toContain("noindex");
    expect(
      locations.some(
        (url) => new URL(url).pathname + new URL(url).search === path,
      ),
    ).toBe(false);
  }
  expect((await crawl(request, "/shop?page=999999")).status()).toBe(404);
  expect((await crawl(request, "/shop?page=invalid")).status()).toBe(404);
});

test("large catalog pagination has distinct crawlable pages and links", async ({
  request,
}) => {
  test.skip(
    process.env.TEST_SEO_LARGE !== "1",
    "Requires a catalog with at least ten published lamps.",
  );
  const [base, next, tracked, filtered] = await Promise.all(
    [
      "/shop",
      "/shop?page=2",
      "/shop?page=2&utm_source=journal",
      "/shop?page=2&sort=price-asc",
    ].map(async (path) => (await crawl(request, path)).text()),
  );
  expect(canonical(next)).toBe(canonical(base) + "?page=2");
  expect(canonical(tracked)).toBe(canonical(next));
  expect(meta(next, "robots") ?? "").not.toContain("noindex");
  expect(meta(filtered, "robots")).toContain("noindex");
  expect(canonical(filtered)).toBe(canonical(base));
  expect(base).toContain('href="/shop?page=2"');
  expect(next).not.toContain('href="/shop?page=1"');
  const items = (html: string) =>
    schemas(html)
      .find((schema) => schema["@type"] === "ItemList")
      ?.itemListElement?.map((item) => item.url);
  expect(items(next)?.length).toBeGreaterThan(0);
  expect(items(next)?.some((url) => items(base)?.includes(url))).toBe(false);
});
