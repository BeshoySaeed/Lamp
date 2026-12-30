import { Prisma } from "../generated/prisma/client";
import { partKinds } from "./part-stock";

export type DeleteTarget = { kind: "product" | "part"; id: string };
export type DeleteBlockers = {
  lamps: boolean;
  configurations: boolean;
  carts: boolean;
  orders: boolean;
  wishlists: boolean;
  reviews: boolean;
};
export type DeleteResult =
  | { status: "deleted" | "missing" | "active" }
  | { status: "blocked"; blockers: DeleteBlockers };

export async function deletionBlockers(
  tx: Prisma.TransactionClient,
  target: DeleteTarget,
) {
  const { id } = target;
  if (target.kind === "product") {
    const snapshot = JSON.stringify([{ slug: id }]);
    const [references] = await tx.$queryRaw<DeleteBlockers[]>`
      SELECT false AS lamps,
        EXISTS (SELECT 1 FROM "ProductVariant" WHERE "productSlug" = ${id}) AS configurations,
        EXISTS (SELECT 1 FROM "Cart" WHERE items @> ${snapshot}::jsonb) AS carts,
        EXISTS (SELECT 1 FROM "Order" WHERE items @> ${snapshot}::jsonb) AS orders,
        EXISTS (SELECT 1 FROM "Wishlist" WHERE "productSlug" = ${id}) AS wishlists,
        EXISTS (SELECT 1 FROM "Review" WHERE "productSlug" = ${id}) AS reviews
    `;
    return references;
  }

  const configs = partKinds.map((kind) => ({ [kind]: id }));
  const configMatch = Prisma.join(
    configs.map(
      (config) => Prisma.sql`config @> ${JSON.stringify(config)}::jsonb`,
    ),
    " OR ",
  );
  const itemMatch = Prisma.join(
    configs.map(
      (config) => Prisma.sql`items @> ${JSON.stringify([{ config }])}::jsonb`,
    ),
    " OR ",
  );
  const orderPartIds = JSON.stringify([{ partIds: [id] }]);
  const [references] = await tx.$queryRaw<DeleteBlockers[]>`
    SELECT EXISTS (SELECT 1 FROM "Product" WHERE ${configMatch}
        OR ("compatibility"->'allowed'->'shade') ? ${id}
        OR ("compatibility"->'allowed'->'stem') ? ${id}
        OR ("compatibility"->'allowed'->'finish') ? ${id}
        OR EXISTS (
          SELECT 1 FROM jsonb_array_elements(COALESCE("compatibility"->'excludedPairs', '[]'::jsonb)) AS pair
          WHERE pair ? ${id}
        )
      ) AS lamps,
      EXISTS (SELECT 1 FROM "ProductVariant" WHERE ${configMatch}) AS configurations,
      EXISTS (SELECT 1 FROM "Cart" WHERE ${itemMatch}) AS carts,
      EXISTS (SELECT 1 FROM "Order" WHERE ${itemMatch} OR items @> ${orderPartIds}::jsonb) AS orders,
      false AS wishlists, false AS reviews
  `;
  return references;
}

export async function deleteArchivedCatalogItem(
  tx: Prisma.TransactionClient,
  target: DeleteTarget,
): Promise<DeleteResult> {
  const { id } = target;
  const [item] =
    target.kind === "product"
      ? await tx.$queryRaw<
          { active: boolean }[]
        >`SELECT active FROM "Product" WHERE slug = ${id} FOR UPDATE`
      : await tx.$queryRaw<
          { active: boolean }[]
        >`SELECT active FROM "LampPart" WHERE id = ${id} FOR UPDATE`;
  if (!item) return { status: "missing" };
  if (item.active) return { status: "active" };

  const blockers = await deletionBlockers(tx, target);
  if (Object.values(blockers).some(Boolean))
    return { status: "blocked", blockers };

  // Photos and inventory belong to the catalog entry. Customer records are guarded above.
  const images =
    target.kind === "product"
      ? await tx.productImage.findMany({
          where: { productSlug: id },
          select: { mediaId: true },
        })
      : await tx.lampPartImage.findMany({
          where: { partId: id },
          select: { mediaId: true },
        });
  if (target.kind === "product") {
    await tx.productImage.deleteMany({ where: { productSlug: id } });
    await tx.inventory.deleteMany({ where: { productSlug: id } });
    await tx.product.delete({ where: { slug: id } });
  } else {
    await tx.lampPartImage.deleteMany({ where: { partId: id } });
    await tx.lampPart.delete({ where: { id } });
  }
  const mediaIds = images.flatMap(({ mediaId }) => (mediaId ? [mediaId] : []));
  if (mediaIds.length) {
    await tx.mediaAsset.deleteMany({
      where: {
        id: { in: mediaIds },
        productImage: { is: null },
        partImage: { is: null },
      },
    });
  }
  return { status: "deleted" };
}
