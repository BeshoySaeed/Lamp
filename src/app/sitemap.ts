import type { MetadataRoute } from "next";
import { absolute } from "@/lib/seo";
import {
  products,
  getCategories,
  getCollections,
  getArticles,
} from "@/lib/store";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [p, c, k, a] = await Promise.all([
    products(),
    getCategories(),
    getCollections(),
    getArticles(),
  ]);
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
    ...p.map((x) => "/shop/" + x.slug),
    ...c.map((x) => "/category/" + x.slug),
    ...k.map((x) => "/collections/" + x.slug),
    ...a.map((x) => "/journal/" + x.slug),
  ].map((path) => ({ url: absolute(path) }));
}
