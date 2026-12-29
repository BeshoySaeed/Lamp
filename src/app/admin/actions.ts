"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { adminDatabase } from "@/lib/admin";
import { Prisma } from "@/generated/prisma/client";
import { chosenParts, demand } from "@/lib/part-stock";
import { readParts } from "@/lib/parts-store";
import { slugSchema, configSchema, dollarInput } from "@/lib/schema";
import { sampleProducts } from "@/lib/catalog";

const text = (max: number) => z.string().trim().min(2).max(max);
const imagePath = z
  .string()
  .regex(/^\/images\/[a-z\d-]+\.(webp|avif|jpg|png)$/);
const stock = z.coerce.number().int().min(0).max(100000);
const accessory = z.object({
  slug: slugSchema,
  name: text(80),
  description: text(250),
});
export async function saveProduct(form: FormData) {
  const tx = await adminDatabase();
  const isNew = form.get("mode") === "new";
  const submittedSlug = slugSchema.safeParse(form.get("slug")).data;
  const editor =
    isNew || !submittedSlug
      ? "/admin/products?view=new"
      : "/admin/products?edit=" + encodeURIComponent(submittedSlug);
  const data = z
    .object({
      slug: slugSchema,
      name: text(80),
      summary: text(500),
      categorySlug: slugSchema,
      collectionSlug: slugSchema,
      price: dollarInput.pipe(z.number().int().min(5000).max(10000000)),
      stock,
      material: text(150),
      dimensions: text(100),
      image: imagePath,
    })
    .safeParse(Object.fromEntries(form));
  const selected = configSchema.safeParse(Object.fromEntries(form));
  if (!data.success || !selected.success) redirect(editor + "&status=invalid");
  const { slug, stock: quantity, image, ...fields } = data.data;
  const config = selected.data;
  const customizable = form.get("customizable") === "on";
  const saved = await tx
    .$transaction(async (connection) => {
      const defaults = Object.values(config);
      await connection.$queryRaw`SELECT id FROM "LampPart" WHERE id IN (${Prisma.join(defaults)}) ORDER BY id FOR UPDATE`;
      if (
        chosenParts(await readParts(connection), config).some(
          (part) => !part?.active,
        )
      )
        return "invalid-parts";
      if (
        isNew &&
        (await connection.product.findUnique({
          where: { slug },
          select: { slug: true },
        }))
      )
        return "duplicate";
      const create = {
        slug,
        ...fields,
        config,
        customizable,
        glow: sampleProducts[0].glow,
        inventory: { create: { quantity } },
        images: { create: { url: image, alt: fields.name + " lamp" } },
      };
      if (isNew) await connection.product.create({ data: create });
      else
        await connection.product.upsert({
          where: { slug },
          update: {
            ...fields,
            config,
            customizable,
            active: true,
            inventory: {
              upsert: { create: { quantity }, update: { quantity } },
            },
            images: {
              upsert: {
                where: {
                  productSlug_position: { productSlug: slug, position: 0 },
                },
                create: { url: image, alt: fields.name + " lamp" },
                update: { url: image, alt: fields.name + " lamp" },
              },
            },
          },
          create,
        });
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
  if (saved !== "saved") redirect(editor + "&status=" + saved);
  updateTag("catalog");
  revalidatePath("/admin/products");
  redirect(
    "/admin/products?edit=" + encodeURIComponent(slug) + "&status=saved",
  );
}
export async function archiveProduct(form: FormData) {
  const tx = await adminDatabase();
  await tx.product.update({
    where: { slug: slugSchema.parse(form.get("slug")) },
    data: { active: false },
  });
  updateTag("catalog");
  revalidatePath("/admin/products");
  redirect("/admin/products?status=archived");
}
export async function saveStock(form: FormData) {
  const tx = await adminDatabase();
  const productSlug = slugSchema.parse(form.get("slug"));
  const quantity = stock.parse(form.get("stock"));
  await tx.inventory.upsert({
    where: { productSlug },
    create: { productSlug, quantity },
    update: { quantity },
  });
  updateTag("catalog");
  revalidatePath("/admin/products");
  redirect(
    "/admin/products?edit=" +
      encodeURIComponent(productSlug) +
      "&status=inventory",
  );
}
export async function saveCategory(form: FormData) {
  const tx = await adminDatabase();
  const parsed = accessory.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/collections?status=invalid");
  const { slug, ...data } = parsed.data;
  await tx.category.upsert({
    where: { slug },
    create: { slug, ...data },
    update: data,
  });
  revalidatePath("/", "layout");
  redirect("/admin/collections?status=saved");
}
export async function saveCollection(form: FormData) {
  const tx = await adminDatabase();
  const parsed = accessory
    .extend({ image: imagePath })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/collections?status=invalid");
  const { slug, ...data } = parsed.data;
  await tx.collection.upsert({
    where: { slug },
    create: { slug, ...data },
    update: data,
  });
  revalidatePath("/", "layout");
  redirect("/admin/collections?status=saved");
}
export async function saveOrder(form: FormData) {
  const tx = await adminDatabase();
  const id = z.uuid().parse(form.get("id"));
  const status = z.enum(["SHIPPED", "CANCELLED"]).parse(form.get("status"));
  if (status === "SHIPPED")
    await tx.order.updateMany({
      where: { id, status: "TEST_CONFIRMED" },
      data: { status },
    });
  else
    await tx.$transaction(async (db) => {
      const order = await db.order.findUnique({ where: { id } });
      if (!order || order.status !== "TEST_CONFIRMED") return;
      const updated = await db.order.updateMany({
        where: { id, status: "TEST_CONFIRMED" },
        data: { status },
      });
      if (!updated.count) return;
      const items = z
        .array(
          z.object({
            slug: slugSchema,
            quantity: z.number().int().positive(),
            partIds: z.array(slugSchema).optional(),
          }),
        )
        .parse(order.items);
      for (const [partId, quantity] of demand(
        items.map((item) => ({ ...item, partIds: item.partIds ?? [] })),
      )) {
        await db.lampPart.update({
          where: { id: partId },
          data: { stock: { increment: quantity } },
        });
      }
      for (const line of items.sort((a, b) => a.slug.localeCompare(b.slug)))
        await db.inventory.update({
          where: { productSlug: line.slug },
          data: { quantity: { increment: line.quantity } },
        });
    });
  updateTag("catalog");
  revalidatePath("/admin/orders");
}
