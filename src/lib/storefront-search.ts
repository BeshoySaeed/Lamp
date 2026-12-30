import { unstable_cache } from "next/cache";
import {
  prepareSearchEntry,
  prepareSearchQuery,
  rankSearchEntry,
} from "./catalog-search";
import { catalogCacheScope } from "./db";
import { getRoomScene } from "./editorial";
import { roomCollectionPath, roomCollectionSamples } from "./room-collections";
import { getArticles, getCollections, products } from "./store";
import { categoryName } from "./catalog";

export type StorefrontSearchResult = {
  label: string;
  href: string;
  kind: "Lamp" | "Collection" | "Journal guide" | "Journal article";
};

const storefrontIndex = unstable_cache(
  async () => {
    const [lamps, collections, articles] = await Promise.all([
      products(),
      getCollections(),
      getArticles(),
    ]);
    const entries: {
      result: StorefrontSearchResult;
      search: ReturnType<typeof prepareSearchEntry>;
    }[] = [];
    function add(
      result: StorefrontSearchResult,
      summary: string,
      material = "",
      category = "",
    ) {
      entries.push({
        result,
        search: prepareSearchEntry({
          slug: result.href,
          name: result.label,
          material,
          category,
          categorySlug: "",
          summary,
        }),
      });
    }
    const populatedCollections = new Set(lamps.map((lamp) => lamp.collection));
    for (const lamp of lamps)
      add(
        { label: lamp.name, href: "/shop/" + lamp.slug, kind: "Lamp" },
        lamp.summary,
        lamp.material,
        lamp.categoryLabel ?? categoryName(lamp.category),
      );
    for (const collection of collections.filter(({ slug }) =>
      populatedCollections.has(slug),
    ))
      add(
        {
          label: collection.name,
          href: "/collections/" + collection.slug,
          kind: "Collection",
        },
        collection.description,
      );
    const rooms = await Promise.all(
      roomCollectionSamples.map(async (sample) => ({
        sample,
        ...(await getRoomScene(sample)),
      })),
    );
    for (const story of rooms) {
      add(
        {
          label: story.label,
          href: roomCollectionPath(story.sample),
          kind: "Collection",
        },
        story.description,
      );
    }
    for (const article of articles)
      add(
        {
          label: article.title,
          href: "/journal/" + article.slug,
          kind: article.kind === "guide" ? "Journal guide" : "Journal article",
        },
        article.description,
      );
    return entries;
  },
  ["vesper-storefront-search-v1", catalogCacheScope],
  { tags: ["catalog", "storefront-search"], revalidate: 60 },
);

export async function searchStorefront(query: string, includeLamps = true) {
  const prepared = prepareSearchQuery(query.trim().slice(0, 80));
  if (!prepared.text) return [];
  const results = [];
  for (const { result, search } of await storefrontIndex()) {
    if (!includeLamps && result.kind === "Lamp") continue;
    const score = rankSearchEntry(search, prepared);
    if (score > 0) results.push({ ...result, score });
  }
  return results
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .map(({ label, href, kind }) => ({ label, href, kind }));
}
