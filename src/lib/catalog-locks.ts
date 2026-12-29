import { Prisma } from "../generated/prisma/client";
import type { CartLine } from "./schema";

// Catalog writes also acquire part locks before lamp locks. Keep that order.
export async function lockCartReferences(
  tx: Prisma.TransactionClient,
  lines: CartLine[],
  mode: "cart" | "checkout",
) {
  if (!lines.length) return;
  const partIds = [
    ...new Set(lines.flatMap(({ config }) => Object.values(config))),
  ];
  const productIds = [...new Set(lines.map(({ slug }) => slug))];
  const partLock =
    mode === "checkout" ? Prisma.sql`FOR UPDATE` : Prisma.sql`FOR SHARE`;
  await tx.$queryRaw`SELECT id FROM "LampPart" WHERE id IN (${Prisma.join(partIds)}) ORDER BY id ${partLock}`;
  await tx.$queryRaw`SELECT slug FROM "Product" WHERE slug IN (${Prisma.join(productIds)}) ORDER BY slug FOR SHARE`;
}
