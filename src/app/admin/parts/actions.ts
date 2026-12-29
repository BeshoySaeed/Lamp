"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { adminDatabase } from "@/lib/admin";
import { slugSchema, configSchema, dollarInput } from "@/lib/schema";
import { partKinds, previewProfiles } from "@/lib/part-stock";
import type { LampPartKind } from "@/generated/prisma/client";

const partInput = z.object({
  id: slugSchema,
  kind: z.enum(partKinds),
  name: z.string().trim().min(2).max(80),
  extra: dollarInput.pipe(z.number().int().min(0).max(100000)),
  stock: z.coerce.number().int().min(0).max(100000),
  profile: z.string().max(20),
  color: z.string().max(7).optional(),
});

export async function savePart(form: FormData) {
  const db = await adminDatabase();
  const parsed = partInput.safeParse(Object.fromEntries(form));
  const partId = slugSchema.safeParse(form.get("id")).data;
  const kindInput =
    z.enum(partKinds).safeParse(form.get("kind")).data ?? "shade";
  const editor =
    form.get("mode") === "edit" && partId
      ? "/admin/parts?edit=" + encodeURIComponent(partId)
      : "/admin/parts?new=" + kindInput;
  if (!parsed.success) redirect(editor + "&status=invalid");
  const { id, kind, color, profile, ...values } = parsed.data;
  if (
    !(previewProfiles[kind] as readonly string[]).includes(profile) ||
    (kind === "finish" && !/^#[a-f\d]{6}$/i.test(color ?? ""))
  ) {
    redirect(editor + "&status=invalid");
  }
  const dbKind = kind.toUpperCase() as LampPartKind;
  const part = { ...values, color: kind === "finish" ? color! : null, profile };

  const outcome = await db
    .$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "LampPart" WHERE id = ${id} FOR UPDATE`;
      const existing = await tx.lampPart.findUnique({ where: { id } });
      if (form.get("mode") === "create") {
        if (existing) return "duplicate";
        await tx.lampPart.create({ data: { id, kind: dbKind, ...part } });
      } else {
        if (!existing || existing.kind !== dbKind) return "invalid";
        await tx.lampPart.update({ where: { id }, data: part });
      }
      return "saved";
    })
    .catch((error: unknown) => {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2002"
      )
        return "duplicate";
      throw error;
    });

  if (outcome === "saved") {
    updateTag("catalog");
    revalidatePath("/admin");
  }
  redirect(
    (outcome === "saved"
      ? "/admin/parts?edit=" + encodeURIComponent(id)
      : editor) +
      "&status=" +
      outcome,
  );
}

export async function setPartActive(form: FormData) {
  const db = await adminDatabase();
  const id = slugSchema.parse(form.get("id"));
  const active = form.get("active") === "1";
  const status = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "LampPart" WHERE id = ${id} FOR UPDATE`;
    if (!active) {
      const products = await tx.product.findMany({
        where: { active: true },
        select: { config: true },
      });
      if (
        products.some((p) =>
          Object.values(configSchema.parse(p.config)).includes(id),
        )
      )
        return "in-use";
    }
    const result = await tx.lampPart.updateMany({
      where: { id },
      data: { active },
    });
    return result.count ? "saved" : "invalid";
  });
  updateTag("catalog");
  revalidatePath("/admin");
  redirect("/admin/parts?edit=" + encodeURIComponent(id) + "&status=" + status);
}
