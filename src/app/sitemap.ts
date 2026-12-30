import type { MetadataRoute } from "next";
import { absolute } from "@/lib/seo";
import {
  roomCollectionPath,
  roomCollectionSamples,
} from "@/lib/room-collections";
import {
  products,
  getCategories,
  getCollections,
  getArticles,
} from "@/lib/store";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [lamps, categories, collections, articles] = await Promise.all([
    products(),
    getCategories(),
    getCollections(),
    getArticles(),
  ]);
  const populatedCategories = new Set(lamps.map(({ category }) => category));
  const populatedCollections = new Set(
    lamps.map(({ collection }) => collection),
  );
  return [
    "/",
    "/shop",
    "/studio",
    "/room-preview",
    "/collections",
    "/inspiration",
    "/about",
    "/journal",
    "/contact",
    "/faq",
    "/shipping-returns",
    "/privacy",
    "/terms",
    "/accessibility",
    ...categories
      .filter(({ slug }) => populatedCategories.has(slug))
      .map(({ slug }) => "/category/" + slug),
    ...collections
      .filter(({ slug }) => populatedCollections.has(slug))
      .map(({ slug }) => "/collections/" + slug),
    ...roomCollectionSamples
      .filter((sample) =>
        lamps.some((lamp) => lamp.merchandising?.rooms[sample]),
      )
      .map(roomCollectionPath),
  ]
    .map((path) => ({ url: absolute(path) }))
    .concat([
      ...lamps.map(({ slug, image, hasPhoto }) => ({
        url: absolute("/shop/" + slug),
        ...(hasPhoto === false ? {} : { images: [absolute(image)] }),
      })),
      ...articles.map(({ slug, image }) => ({
        url: absolute("/journal/" + slug),
        images: [absolute(image)],
      })),
    ]);
}
