import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { defaultLampGlow } from "../src/lib/catalog";
import { sampleParts } from "../src/lib/part-stock";

export const standard = { shade: "dome", stem: "short", finish: "umber" };
export const scenario = process.env.TEST_JOURNEY_SCENARIO;

export function journeyDatabase() {
  const connectionString = process.env.VESPER_JOURNEY_DB;
  if (
    !connectionString ||
    !new URL(connectionString).pathname.startsWith("/vesper_journey_")
  ) {
    throw new Error("Use a disposable vesper_journey_ database.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export async function seedJourneyCatalog(db: PrismaClient) {
  const expected =
    scenario === "empty"
      ? []
      : scenario === "single"
        ? ["atelier-spot"]
        : [
            "nook-spot",
            "task-line",
            "linen-beam",
            "reserved-light",
            "archived-light",
          ];
  const existing = await db.product.findMany({ select: { slug: true } });
  if (existing.length) {
    if (
      existing.length === expected.length &&
      existing.every(({ slug }) => expected.includes(slug))
    )
      return;
    throw new Error(
      "Start with an empty database or the matching journey-test catalog.",
    );
  }
  if (scenario === "empty") return;
  await db.category.upsert({
    where: { slug: "reading-spots" },
    update: {},
    create: {
      slug: "reading-spots",
      name: "Reading spotlights",
      description: "Focused lighting for a comfortable chair.",
    },
  });
  await db.collection.upsert({
    where: { slug: "evening-line" },
    update: {},
    create: {
      slug: "evening-line",
      name: "Evening Line",
      description: "Reading and task lighting.",
      image: "/images/room.webp",
    },
  });
  await db.lampPart.createMany({
    skipDuplicates: true,
    data: sampleParts.map(({ kind, ...part }) => ({
      ...part,
      kind: kind.toUpperCase() as "SHADE" | "STEM" | "FINISH",
      stock: part.id === "cone" && scenario === "mixed" ? 1 : part.stock,
    })),
  });
  if (scenario === "mixed") {
    await db.lampPart.update({ where: { id: "cone" }, data: { stock: 1 } });
  }
  const base = {
    summary: "Directional light for reading.",
    material: "Linen and steel",
    dimensions: "",
    categorySlug: "reading-spots",
    collectionSlug: "evening-line",
    config: standard,
    glow: defaultLampGlow,
    inventory: { create: { quantity: 4 } },
  };
  if (scenario === "single") {
    await db.product.create({
      data: {
        ...base,
        slug: "atelier-spot",
        name: "Atelier Spot",
        price: 185000,
        customizable: false,
      },
    });
    return;
  }
  if (scenario !== "mixed") throw new Error("Unknown journey-test catalog.");
  await db.product.create({
    data: {
      ...base,
      slug: "nook-spot",
      name: "Nook Spot",
      price: 41000,
      compatibility: {
        allowed: { shade: ["cone"], stem: ["arc"], finish: ["bronze"] },
        excludedPairs: [
          ["dome", "arc"],
          ["cone", "short"],
        ],
      },
    },
  });
  await db.product.create({
    data: {
      ...base,
      slug: "task-line",
      name: "Task Line",
      price: 29000,
      config: { ...standard, shade: "cone" },
      customizable: false,
      previewEnabled: false,
    },
  });
  await db.product.create({
    data: {
      ...base,
      slug: "linen-beam",
      name: "Linen Beam",
      price: 32000,
      images: {
        create: { url: "/images/detail.webp", alt: "Linen Beam product photo" },
      },
    },
  });
  await db.product.create({
    data: {
      ...base,
      slug: "reserved-light",
      name: "Reserved Light",
      price: 24500,
      inventory: { create: { quantity: 0 } },
    },
  });
  await db.product.create({
    data: {
      ...base,
      slug: "archived-light",
      name: "Archived Light",
      price: 25500,
      active: false,
    },
  });
}
