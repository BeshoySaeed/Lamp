"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { adminDatabase } from "@/lib/admin";
import {
  deleteArchivedCatalogItem,
  type DeleteBlockers,
} from "@/lib/catalog-deletion";
import { slugSchema } from "@/lib/schema";

export type DeleteState = { message?: string; blockers?: DeleteBlockers };
const requestSchema = z.object({
  kind: z.enum(["product", "part"]),
  id: slugSchema,
  confirmed: z.literal("yes"),
});

export async function permanentlyDelete(
  _previous: DeleteState,
  form: FormData,
): Promise<DeleteState> {
  const db = await adminDatabase();
  const request = requestSchema.safeParse(Object.fromEntries(form));
  if (!request.success)
    return { message: "Confirm the item you want to delete." };

  let result;
  try {
    result = await db.$transaction(
      (tx) => deleteArchivedCatalogItem(tx, request.data),
      { isolationLevel: "ReadCommitted" },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      return {
        message:
          "This item is still connected to a saved record. Nothing was deleted.",
      };
    }
    throw error;
  }
  if (result.status === "active")
    return { message: "Archive this item before deleting it." };
  if (result.status === "missing")
    return { message: "This item is no longer in the catalog." };
  if (result.status === "blocked") return { blockers: result.blockers };

  updateTag("catalog");
  redirect(
    request.data.kind === "product"
      ? "/admin/products?status=deleted"
      : "/admin/parts?status=deleted",
  );
}
