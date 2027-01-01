import type { Prisma } from "@/generated/prisma/client";
import { cartSchema, slugSchema } from "@/lib/schema";
import { z } from "zod";
import { cartCatalog, checkoutQuote, priceLines } from "@/lib/commerce";
import { lockCartReferences } from "@/lib/catalog-locks";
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
  const { products, parts } = await cartCatalog(current, tx);
  const items = priceLines(current, products, parts);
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

export async function restoreOrderStock(
  db: Prisma.TransactionClient,
  snapshot: Prisma.JsonValue,
) {
  const items = z
    .array(
      z.object({
        slug: slugSchema,
        quantity: z.number().int().positive(),
        partIds: z.array(slugSchema).default([]),
      }),
    )
    .parse(snapshot);
  for (const [partId, quantity] of demand(items)) {
    await db.lampPart.update({
      where: { id: partId },
      data: { stock: { increment: quantity } },
    });
  }
  for (const line of items.sort((a, b) => a.slug.localeCompare(b.slug))) {
    await db.inventory.update({
      where: { productSlug: line.slug },
      data: { quantity: { increment: line.quantity } },
    });
  }
}
