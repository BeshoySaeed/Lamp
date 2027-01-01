import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db, catalogCacheScope } from "./db";
import type { Prisma } from "../generated/prisma/client";
import { photoURL } from "./media-types";
import { sampleParts, type LampPart, type PartKind } from "./part-stock";

type PartConnection = Pick<Prisma.TransactionClient, "lampPart">;

export async function readParts(
  connection: PartConnection | null = db,
  ids?: string[],
): Promise<LampPart[]> {
  if (!connection) return sampleParts;
  if (ids?.length === 0) return [];
  const rows = await connection.lampPart.findMany({
    where: ids ? { id: { in: ids } } : undefined,
    omit: { verification: true },
    orderBy: [{ kind: "asc" }, { name: "asc" }],
  });
  return rows.map((part) => ({
    ...part,
    kind: part.kind.toLowerCase() as PartKind,
  }));
}
export const getParts = cache(
  unstable_cache(
    () => readParts(),
    ["vesper-lamp-parts-v2", catalogCacheScope],
    {
      revalidate: 60,
      tags: ["catalog"],
    },
  ),
);

export const getPartPhotos = cache(
  unstable_cache(
    async () => {
      if (!db) return {};
      const parts = await db.lampPart.findMany({
        where: { active: true },
        select: {
          id: true,
          images: {
            orderBy: { position: "asc" },
            take: 1,
            select: { mediaId: true },
          },
        },
      });
      return Object.fromEntries(
        parts.flatMap((part) =>
          part.images[0] ? [[part.id, photoURL(part.images[0].mediaId)]] : [],
        ),
      );
    },
    ["vesper-part-photos-v1", catalogCacheScope],
    { revalidate: 60, tags: ["catalog"] },
  ),
);
