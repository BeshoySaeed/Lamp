import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db, catalogCacheScope } from "./db";
import { readParts } from "./parts-store";
import { configurationQuote } from "./part-stock";
import { articles } from "./content";
import {
  categories,
  collections,
  sampleProducts,
  type Product,
} from "./catalog";

const fetchProducts = unstable_cache(
  async (): Promise<Product[]> => {
    if (!db) return sampleProducts;
    const rows = await db.product.findMany({
      where: { active: true },
      include: {
        inventory: true,
        images: { orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: { name: "asc" },
    });
    const parts = await readParts();
    return rows.map((x) => ({
      ...x,
      category: x.categorySlug,
      collection: x.collectionSlug,
      baseStock: x.inventory?.quantity ?? 0,
      stock: configurationQuote(
        {
          price: x.price,
          config: x.config as Product["config"],
          customizable: x.customizable,
          stock: x.inventory?.quantity ?? 0,
        },
        x.config as Product["config"],
        parts,
      ).stock,
      image: x.images[0]?.url ?? "/images/detail.webp",
      config: x.config as Product["config"],
      glow: x.glow as Product["glow"],
    }));
  },
  ["vesper-products-v2", catalogCacheScope],
  { revalidate: 60, tags: ["catalog"] },
);
export const products = cache(fetchProducts);
export const product = cache(async (slug: string) =>
  (await products()).find((p) => p.slug === slug),
);
export const getCategories = cache(async () =>
  db ? db.category.findMany({ orderBy: { name: "asc" } }) : [...categories],
);
export const getCollections = cache(async () =>
  db ? db.collection.findMany({ orderBy: { name: "asc" } }) : collections,
);
export const getArticles = cache(async () =>
  db
    ? (
        await db.blogPost.findMany({
          where: { published: true },
          orderBy: { publishedAt: "desc" },
        })
      ).map((a) => ({ ...a, body: a.body as string[] }))
    : articles,
);
export const reviews = cache(async (slug: string) =>
  db
    ? db.review.findMany({
        where: { productSlug: slug, published: true },
        include: { user: { select: { name: true } } },
        take: 24,
      })
    : [],
);
export const productImages = cache(async (slug: string) =>
  db
    ? db.productImage.findMany({
        where: { productSlug: slug },
        orderBy: { position: "asc" },
      })
    : [],
);
export const storedVariants = cache(async (slug: string) =>
  db
    ? db.productVariant.findMany({
        where: { productSlug: slug },
        orderBy: { name: "asc" },
      })
    : [],
);
