import { sampleParts } from "../src/lib/part-stock";
import type { LampPartKind } from "../src/generated/prisma/client";
import "dotenv/config";
import { db } from "../src/lib/db";
import { categories, collections, sampleProducts } from "../src/lib/catalog";
import { articles } from "../src/lib/content";
import { demoMerchandising } from "../src/lib/demo-merchandising";
import { hashPassword } from "../src/lib/password";
import { accountSchema } from "../src/lib/schema";
if (!db) throw Error("Set DATABASE_URL before seeding.");
try {
  for (const { kind, ...part } of sampleParts) {
    await db.lampPart.upsert({
      where: { id: part.id },
      update: {},
      create: { ...part, kind: kind.toUpperCase() as LampPartKind },
    });
  }
  for (const c of categories)
    await db.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
  for (const c of collections)
    await db.collection.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
  for (const item of sampleProducts) {
    const { slug, category, collection, stock, image, ...fields } = item;
    await db.product.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        ...fields,
        merchandising: demoMerchandising[slug],
        categorySlug: category,
        collectionSlug: collection,
        images: {
          create: { url: image, alt: item.name + " lamp", position: 0 },
        },
        inventory: { create: { quantity: stock } },
        variants: {
          create: { name: "Studio configuration", config: item.config },
        },
      },
    });
  }
  for (const a of articles)
    await db.blogPost.upsert({
      where: { slug: a.slug },
      update: {},
      create: { ...a, published: true },
    });
  if (process.env.ADMIN_EMAIL || process.env.ADMIN_PASSWORD) {
    const admin = accountSchema.parse({
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    });
    await db.user.upsert({
      where: { email: admin.email },
      update: {},
      create: {
        email: admin.email,
        name: "Vesper Studio",
        role: "ADMIN",
        passwordHash: hashPassword(admin.password),
      },
    });
  }
} finally {
  await db.$disconnect();
}
