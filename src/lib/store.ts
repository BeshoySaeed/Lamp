import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db, catalogCacheScope } from "./db";
import { readParts } from "./parts-store";
import { configurationQuote } from "./part-stock";
import { articles, lightingGuides } from "./content";
import { demoMerchandising } from "./demo-merchandising";
import { merchandisingSchema } from "./merchandising";
import { readCompatibility } from "./schema";
import { readRoomSample } from "./room-samples";
import { getRoomScene } from "./editorial";
import { guideStepsSchema } from "./editorial-schema";
import { publicSpecificationGroups } from "./product-checklist";
import {
  categories,
  collections,
  sampleProducts,
  type Product,
} from "./catalog";

const fetchProducts = unstable_cache(
  async (): Promise<Product[]> => {
    if (!db)
      return sampleProducts.map((product) => ({
        ...product,
        merchandising: demoMerchandising[product.slug],
      }));
    const rows = await db.product.findMany({
      where: { active: true },
      omit: { checklist: true },
      include: {
        category: { select: { name: true } },
        inventory: true,
        images: { orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: { name: "asc" },
    });
    const parts = await readParts();
    return rows.map((x) => {
      const compatibility = readCompatibility(x.compatibility);
      return {
        ...x,
        category: x.categorySlug,
        categoryLabel: x.category.name,
        collection: x.collectionSlug,
        baseStock: x.inventory?.quantity ?? 0,
        stock: configurationQuote(
          {
            price: x.price,
            config: x.config as Product["config"],
            customizable: x.customizable,
            compatibility,
            stock: x.inventory?.quantity ?? 0,
          },
          x.config as Product["config"],
          parts,
        ).stock,
        image: x.images[0]?.url ?? "/images/detail.webp",
        imageAlt: x.images[0]?.alt,
        hasPhoto: x.images.length > 0,
        merchandising: merchandisingSchema.safeParse(x.merchandising).data,
        compatibility,
        config: x.config as Product["config"],
        glow: x.glow as Product["glow"],
      };
    });
  },
  ["vesper-products-v7", catalogCacheScope],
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
export const getArticles = cache(async () => {
  const existing = db
    ? await db.blogPost.findMany({
        where: { published: true },
        orderBy: [{ publishedAt: "desc" }, { slug: "asc" }],
      })
    : [];
  const guides = db
    ? existing.flatMap((entry) => {
        const sample = readRoomSample(entry.sample);
        const steps = guideStepsSchema.safeParse(entry.body).data;
        return sample && steps ? [{ ...entry, sample, steps }] : [];
      })
    : lightingGuides;
  const journal = db
    ? existing
        .filter(({ sample }) => sample === null)
        .map((entry) => ({
          ...entry,
          body: Array.isArray(entry.body)
            ? entry.body.filter(
                (value): value is string => typeof value === "string",
              )
            : [],
        }))
    : articles;
  return [
    ...(await Promise.all(
      guides.map(async (guide) => {
        const scene = await getRoomScene(guide.sample);
        return {
          ...guide,
          kind: "guide" as const,
          image: scene.image,
          imageAlt: scene.alt,
        };
      }),
    )),
    ...journal.map((article) => ({ ...article, kind: "article" as const })),
  ];
});
export const reviews = cache(async (slug: string) =>
  db
    ? db.review.findMany({
        where: { productSlug: slug, published: true },
        include: { user: { select: { name: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 24,
      })
    : [],
);
export const reviewSummary = cache(async (slug: string) =>
  db?.review.aggregate({
    where: { productSlug: slug, published: true },
    _avg: { rating: true },
    _count: true,
  }),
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
export async function specificationsForProducts(slugs: string[]) {
  const records = slugs.length
    ? await db?.product.findMany({
        where: { slug: { in: slugs } },
        select: { slug: true, checklist: true },
      })
    : [];
  return new Map(
    records?.map(({ slug, checklist }) => [
      slug,
      publicSpecificationGroups(checklist),
    ]),
  );
}
export const productSpecifications = cache(
  async (slug: string) =>
    (await specificationsForProducts([slug])).get(slug) ?? [],
);
