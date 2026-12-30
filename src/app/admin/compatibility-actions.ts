"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { adminDatabase } from "@/lib/admin";
import { compatibleConfiguration } from "@/lib/lamp-compatibility";
import { partKinds } from "@/lib/part-stock";
import { compatibilitySchema, configSchema, slugSchema } from "@/lib/schema";

export async function saveCompatibility(form: FormData) {
  const db = await adminDatabase();
  const slug = slugSchema.safeParse(form.get("slug")).data;
  if (!slug) redirect("/admin/products");
  const editor = "/admin/products?edit=" + slug;
  const finish = (status: string) =>
    redirect(editor + "&status=" + status + "#compatibility");
  const mode = form.get("compatibilityMode");
  const left = form.getAll("pairLeft");
  const right = form.getAll("pairRight");
  if ((mode !== "all" && mode !== "selected") || left.length !== right.length)
    return finish("invalid-compatibility");
  const input = compatibilitySchema.safeParse({
    allowed:
      mode === "selected"
        ? Object.fromEntries(
            partKinds.map((kind) => [
              kind,
              [...new Set(form.getAll("allow-" + kind))],
            ]),
          )
        : undefined,
    excludedPairs: left.map((a, i) => [a, right[i]]).filter(([a, b]) => a || b),
  });
  if (!input.success) return finish("invalid-compatibility");
  const rules = {
    ...input.data,
    excludedPairs: [
      ...new Map(
        input.data.excludedPairs.map(([a, b]) => [
          [a, b].sort().join(":"),
          [a, b] as [string, string],
        ]),
      ).values(),
    ],
  };
  const ids = [
    ...new Set([
      ...Object.values(rules.allowed ?? {}).flat(),
      ...rules.excludedPairs.flat(),
    ]),
  ];
  const outcome = await db.$transaction(async (tx) => {
    // Match the bag's part-before-product lock order.
    if (ids.length)
      await tx.$queryRaw`SELECT id FROM "LampPart" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE`;
    await tx.$queryRaw`SELECT slug FROM "Product" WHERE slug = ${slug} FOR UPDATE`;
    const lamp = await tx.product.findUnique({
      where: { slug },
      select: { config: true },
    });
    if (!lamp) return "missing";
    const parts = new Map(
      (
        await tx.lampPart.findMany({
          where: { id: { in: ids }, active: true },
          select: { id: true, kind: true },
        })
      ).map(({ id, kind }) => [id, kind.toLowerCase()]),
    );
    const allowed = rules.allowed;
    if (
      parts.size !== ids.length ||
      (allowed &&
        partKinds.some((kind) =>
          allowed[kind].some((id) => parts.get(id) !== kind),
        )) ||
      rules.excludedPairs.some(([a, b]) => parts.get(a) === parts.get(b))
    )
      return "invalid-compatibility";
    const config = configSchema.parse(lamp.config);
    if (!compatibleConfiguration({ config, compatibility: rules }, config))
      return "default-conflict";
    await tx.product.update({
      where: { slug },
      data: {
        compatibility:
          rules.allowed || rules.excludedPairs.length ? rules : Prisma.DbNull,
      },
    });
    return "compatibility";
  });
  if (outcome === "missing") redirect("/admin/products?status=missing");
  if (outcome === "compatibility") {
    updateTag("catalog");
    revalidatePath("/admin/products");
  }
  return finish(outcome);
}
