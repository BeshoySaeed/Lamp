import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { deleteArchivedCatalogItem } from "../src/lib/catalog-deletion";
import { sampleProducts } from "../src/lib/catalog";

const testConnection = process.env.VESPER_DELETE_TEST_DATABASE;

test(
  "deletion guards compatibility rules, saved variants and historical order part references",
  { skip: !testConnection },
  async () => {
    if (!new URL(testConnection!).pathname.startsWith("/vesper_delete_test_")) {
      throw Error(
        "Use a disposable, migrated and seeded deletion-test database.",
      );
    }
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: testConnection! }),
    });
    const rollBack = Error("roll back fixtures");
    try {
      await assert.rejects(
        db.$transaction(async (tx) => {
          const suffix = randomUUID();
          const lamp = "test-lamp-" + suffix;
          const historical = "test-historical-" + suffix;
          const recorded = "test-recorded-" + suffix;
          const variant = "test-variant-" + suffix;
          const active = "test-active-" + suffix;
          const allowed = "test-allowed-" + suffix;
          const excluded = "test-excluded-" + suffix;
          for (const id of [
            historical,
            recorded,
            variant,
            active,
            allowed,
            excluded,
          ]) {
            await tx.lampPart.create({
              data: {
                id,
                kind: "SHADE",
                name: id,
                extra: 0,
                stock: 20,
                active: id === active,
                profile: "dome",
              },
            });
          }
          await tx.product.create({
            data: {
              slug: lamp,
              name: "Test lamp",
              active: false,
              summary: "Test",
              price: 12500,
              material: "Test",
              dimensions: "Test",
              categorySlug: "table",
              collectionSlug: "study-in-light",
              config: sampleProducts[0].config,
              glow: sampleProducts[0].glow,
              compatibility: {
                allowed: { shade: [allowed], stem: [], finish: [] },
                excludedPairs: [[excluded, "short"]],
              },
              variants: {
                create: {
                  name: "Saved shade variant",
                  config: { ...sampleProducts[0].config, shade: variant },
                },
              },
            },
          });
          await tx.order.create({
            data: {
              id: randomUUID(),
              email: "archive-test@example.test",
              status: "CANCELLED",
              shipping: {},
              total: 12500,
              items: [
                {
                  slug: lamp,
                  quantity: 1,
                  config: { ...sampleProducts[0].config, shade: historical },
                  partIds: [recorded],
                },
              ],
            },
          });
          const blockedLamp = await deleteArchivedCatalogItem(tx, {
            kind: "product",
            id: lamp,
          });
          assert.equal(blockedLamp.status, "blocked");
          if (blockedLamp.status === "blocked") {
            assert.equal(blockedLamp.blockers.orders, true);
            assert.equal(blockedLamp.blockers.configurations, true);
          }
          for (const id of [historical, recorded]) {
            const result = await deleteArchivedCatalogItem(tx, {
              kind: "part",
              id,
            });
            assert.equal(result.status, "blocked");
            if (result.status === "blocked")
              assert.equal(result.blockers.orders, true);
          }
          const blockedVariant = await deleteArchivedCatalogItem(tx, {
            kind: "part",
            id: variant,
          });
          assert.equal(blockedVariant.status, "blocked");
          if (blockedVariant.status === "blocked")
            assert.equal(blockedVariant.blockers.configurations, true);
          for (const id of [allowed, excluded]) {
            const result = await deleteArchivedCatalogItem(tx, {
              kind: "part",
              id,
            });
            assert.equal(result.status, "blocked");
            if (result.status === "blocked")
              assert.equal(result.blockers.lamps, true);
          }
          assert.deepEqual(
            await deleteArchivedCatalogItem(tx, { kind: "part", id: active }),
            { status: "active" },
          );
          assert.deepEqual(
            await deleteArchivedCatalogItem(tx, {
              kind: "part",
              id: "missing-" + suffix,
            }),
            { status: "missing" },
          );
          throw rollBack;
        }),
        (error) => error === rollBack,
      );
    } finally {
      await db.$disconnect();
    }
  },
);
