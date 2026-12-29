import { cache } from "react";
import { unstable_cache } from "next/cache";
import { db, catalogCacheScope } from "./db";
import type { Prisma } from "../generated/prisma/client";
import { sampleParts, type LampPart, type PartKind } from "./part-stock";

type PartConnection = Pick<Prisma.TransactionClient, "lampPart">;

export async function readParts(
  connection: PartConnection | null = db,
): Promise<LampPart[]> {
  if (!connection) return sampleParts;
  const rows = await connection.lampPart.findMany({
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
    ["vesper-lamp-parts-v1", catalogCacheScope],
    {
      revalidate: 60,
      tags: ["catalog"],
    },
  ),
);
