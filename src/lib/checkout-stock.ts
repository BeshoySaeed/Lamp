import type { Prisma } from "@/generated/prisma/client";
import { cartSchema, configSchema, readCompatibility } from "@/lib/schema";
import { checkoutQuote, priceLines } from "@/lib/commerce";
import { lockCartReferences } from "@/lib/catalog-locks";
import { readParts } from "@/lib/parts-store";
import { demand } from "@/lib/part-stock";

export class CheckoutError extends Error {
  constructor(
    readonly status: "changed" | "discount" | "delivery" | "payment",
  ) {
    super(status);
  }
}

// The calling transaction must hold the bag lock before pricing or settling it.
export async function priceCheckout(
  tx: Prisma.TransactionClient,
  id: string,
  quote: string,
) {
  const stored = await tx.cart.findUnique({ where: { id } });
  const current = cartSchema.parse(stored?.items ?? []);
  if (!current.length) throw new CheckoutError("changed");
  await lockCartReferences(tx, current, "checkout");
  const slugs = [...new Set(current.map(({ slug }) => slug))].sort();
  const rows = await tx.product.findMany({
    where: { active: true, slug: { in: slugs } },
    include: {
      inventory: true,
      images: { orderBy: { position: "asc" }, take: 1 },
    },
  });
  const items = priceLines(
    current,
    rows.map((row) => ({
      ...row,
      image: row.images[0]?.url,
      stock: row.inventory?.quantity ?? 0,
      config: configSchema.parse(row.config),
      compatibility: readCompatibility(row.compatibility),
    })),
    await readParts(tx),
  );
  if (items.some((item) => !item.available))
    throw Error("Unavailable inventory");
  if (checkoutQuote(items) !== quote) throw new CheckoutError("changed");
  return {
    items,
    slugs,
    subtotal: items.reduce((sum, item) => sum + item.unit * item.quantity, 0),
  };
}

export async function reserveCheckout(
  tx: Prisma.TransactionClient,
  { items, slugs }: Awaited<ReturnType<typeof priceCheckout>>,
) {
  for (const [partId, quantity] of demand(items)) {
    const reserve = await tx.lampPart.updateMany({
      where: { id: partId, active: true, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    if (reserve.count !== 1) throw Error("Unavailable inventory");
  }
  for (const slug of slugs) {
    const quantity = items
      .filter((item) => item.slug === slug)
      .reduce((sum, item) => sum + item.quantity, 0);
    const reserve = await tx.inventory.updateMany({
      where: { productSlug: slug, quantity: { gte: quantity } },
      data: { quantity: { decrement: quantity } },
    });
    if (reserve.count !== 1) throw Error("Unavailable inventory");
  }
}

export function snapshotCheckout(
  items: Awaited<ReturnType<typeof priceCheckout>>["items"],
) {
  return items.map(({ image, ...item }) => ({ ...item, image: image ?? null }));
}
