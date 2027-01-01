import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { cartCatalog, checkoutQuote, priceLines } from "../src/lib/commerce";
import { priceCheckout, reserveCheckout } from "../src/lib/checkout-stock";
import { defaultLampGlow } from "../src/lib/catalog";

const connectionString = process.env.VESPER_CHECKOUT_TEST_DATABASE;

test(
  "two bags cannot reserve the same last shared component across different lamps",
  {
    skip: !connectionString,
  },
  async () => {
    assert.match(new URL(connectionString!).pathname, /^\/vesper_checkout_qa_/);
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    const suffix = randomUUID();
    const config = {
      shade: "race-shade-" + suffix,
      stem: "race-stem-" + suffix,
      finish: "race-finish-" + suffix,
    };
    const slugs = ["race-first-" + suffix, "race-second-" + suffix];
    const carts = [randomUUID(), randomUUID()];
    try {
      await db.lampPart.createMany({
        data: [
          {
            id: config.shade,
            kind: "SHADE",
            stock: 1,
            name: "Fixture shade",
            extra: 0,
            profile: "dome",
          },
          {
            id: config.stem,
            kind: "STEM",
            stock: 5,
            name: "Fixture structure",
            extra: 0,
            profile: "short",
          },
          {
            id: config.finish,
            kind: "FINISH",
            stock: 5,
            name: "Fixture finish",
            extra: 0,
            profile: "finish",
          },
        ],
      });
      for (const slug of slugs)
        await db.product.create({
          data: {
            slug,
            name: slug,
            summary: "Stock race fixture",
            price: 10000,
            material: "",
            dimensions: "",
            config,
            glow: defaultLampGlow,
            categorySlug: "table",
            collectionSlug: "study-in-light",
            inventory: { create: { quantity: 5 } },
          },
        });
      const inputs = await Promise.all(
        slugs.map(async (slug, i) => {
          const items = [{ slug, config, quantity: 1 }];
          await db.cart.create({ data: { id: carts[i], items } });
          const { products, parts } = await cartCatalog(items, db);
          return {
            id: carts[i],
            quote: checkoutQuote(priceLines(items, products, parts)),
          };
        }),
      );
      const outcomes = await Promise.allSettled(
        inputs.map(({ id, quote }) =>
          db.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "Cart" WHERE id = ${id} FOR UPDATE`;
            await reserveCheckout(tx, await priceCheckout(tx, id, quote));
          }),
        ),
      );
      assert.equal(
        outcomes.filter((outcome) => outcome.status === "fulfilled").length,
        1,
      );
      assert.equal(
        (await db.lampPart.findUniqueOrThrow({ where: { id: config.shade } }))
          .stock,
        0,
      );
      const inventory = await db.inventory.findMany({
        where: { productSlug: { in: slugs } },
      });
      assert.deepEqual(
        inventory.map(({ quantity }) => quantity).sort(),
        [4, 5],
      );
    } finally {
      await db.cart.deleteMany({ where: { id: { in: carts } } });
      await db.inventory.deleteMany({ where: { productSlug: { in: slugs } } });
      await db.product.deleteMany({ where: { slug: { in: slugs } } });
      await db.lampPart.deleteMany({
        where: { id: { in: Object.values(config) } },
      });
      await db.$disconnect();
    }
  },
);
