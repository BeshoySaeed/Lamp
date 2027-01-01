import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { releaseUnopenedCardOrders } from "../src/lib/expired-card-orders";
import { sampleProducts } from "../src/lib/catalog";

const connectionString = process.env.VESPER_CHECKOUT_TEST_DATABASE;

test(
  "expired unopened card orders restore stock once and leave provider intentions reserved",
  {
    skip: !connectionString,
  },
  async () => {
    assert.match(new URL(connectionString!).pathname, /^\/vesper_checkout_qa_/);
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    const suffix = randomUUID();
    const slug = "expiry-fixture-" + suffix;
    const partId = "expiry-part-" + suffix;
    const id = randomUUID();
    const providerOrder = randomUUID();
    try {
      await db.lampPart.create({
        data: {
          id: partId,
          kind: "SHADE",
          name: "Expiry fixture",
          extra: 0,
          stock: 0,
          profile: "dome",
        },
      });
      await db.product.create({
        data: {
          slug,
          name: "Expiry fixture",
          summary: "Test",
          price: 10000,
          material: "",
          dimensions: "",
          active: false,
          config: sampleProducts[0].config,
          glow: sampleProducts[0].glow,
          categorySlug: "table",
          collectionSlug: "study-in-light",
          inventory: { create: { quantity: 0 } },
        },
      });
      const order = {
        email: "expiry@example.test",
        items: [{ slug, quantity: 1, partIds: [partId] }],
        shipping: {},
        currency: "EGP",
        total: 10000,
        paymentMethod: "PAYMOB_CARD" as const,
        status: "AWAITING_PAYMENT" as const,
        paymentExpiresAt: new Date(Date.now() - 1000),
      };
      await db.order.createMany({
        data: [
          { id, ...order },
          {
            id: providerOrder,
            ...order,
            paymentOrderId: "fixture-" + suffix,
            paymentUrl: "https://fixture.example.test",
          },
        ],
      });
      await Promise.all([
        releaseUnopenedCardOrders(db),
        releaseUnopenedCardOrders(db),
      ]);
      assert.equal(
        (await db.order.findUniqueOrThrow({ where: { id } })).status,
        "CANCELLED",
      );
      assert.equal(
        (await db.order.findUniqueOrThrow({ where: { id: providerOrder } }))
          .status,
        "AWAITING_PAYMENT",
      );
      assert.equal(
        (await db.inventory.findUniqueOrThrow({ where: { productSlug: slug } }))
          .quantity,
        1,
      );
      assert.equal(
        (await db.lampPart.findUniqueOrThrow({ where: { id: partId } })).stock,
        1,
      );
    } finally {
      await db.order.deleteMany({ where: { id: { in: [id, providerOrder] } } });
      await db.inventory.deleteMany({ where: { productSlug: slug } });
      await db.product.deleteMany({ where: { slug } });
      await db.lampPart.deleteMany({ where: { id: partId } });
      await db.$disconnect();
    }
  },
);
