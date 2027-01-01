"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { adminDatabase } from "@/lib/admin";
import { enqueueOrderMessage } from "@/lib/order-messages";
import { restoreOrderStock } from "@/lib/checkout-stock";
import { Prisma } from "@/generated/prisma/client";
import { chosenParts } from "@/lib/part-stock";
import { readParts } from "@/lib/parts-store";
import {
  slugSchema,
  configSchema,
  moneyInput,
  readCompatibility,
} from "@/lib/schema";
import { compatibleConfiguration } from "@/lib/lamp-compatibility";
import { defaultLampGlow } from "@/lib/catalog";
import { merchandisingSchema } from "@/lib/merchandising";
import { roomCollectionSamples } from "@/lib/room-collections";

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
      price: moneyInput.pipe(z.number().int().min(5000).max(10000000)),
      stock,
      material: z.string().trim().max(150).default(""),
      dimensions: z.string().trim().max(100).default(""),
    })
    .safeParse(Object.fromEntries(form));
  const selected = configSchema.safeParse(Object.fromEntries(form));
  if (!data.success || !selected.success) redirect(editor + "&status=invalid");
  const { slug, stock: quantity, ...fields } = data.data;
  const config = selected.data;
  const customizable = form.get("customizable") === "on";
  const previewEnabled =
    form.get("preview-setting") === "present"
      ? form.get("previewEnabled") === "on"
      : undefined;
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
      if (!isNew) {
        await connection.$queryRaw`SELECT slug FROM "Product" WHERE slug = ${slug} FOR UPDATE`;
        const current = await connection.product.findUnique({
          where: { slug },
          select: { compatibility: true },
        });
        if (!current) return "missing";
        if (
          !compatibleConfiguration(
            { config, compatibility: readCompatibility(current.compatibility) },
            config,
          )
        )
          return "default-conflict";
      }
      const create = {
        slug,
        ...fields,
        config,
        customizable,
        previewEnabled,
        glow: defaultLampGlow,
        inventory: { create: { quantity } },
      };
      if (isNew) await connection.product.create({ data: create });
      else
        await connection.product.update({
          where: { slug },
          data: {
            ...fields,
            config,
            customizable,
            previewEnabled,
            active: true,
            inventory: {
              upsert: { create: { quantity }, update: { quantity } },
            },
          },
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
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "P2025"
      )
        return "missing";
      throw error;
    });
  if (saved === "missing") redirect("/admin/products?status=missing");
  if (saved !== "saved") redirect(editor + "&status=" + saved);
  updateTag("catalog");
  revalidatePath("/admin/products");
  redirect(
    "/admin/products?edit=" +
      encodeURIComponent(slug) +
      "&status=saved" +
      (isNew ? "#photos" : ""),
  );
}

export async function saveProductSearchMetadata(form: FormData) {
  const db = await adminDatabase();
  const slug = slugSchema.safeParse(form.get("slug")).data;
  if (!slug) redirect("/admin/products");
  const editor = "/admin/products?edit=" + encodeURIComponent(slug);
  const fields = z
    .object({
      seoTitle: z.string().trim().max(70),
      seoDescription: z.string().trim().max(170),
    })
    .safeParse(Object.fromEntries(form));
  if (!fields.success) redirect(editor + "&status=invalid-seo#search-metadata");
  const updated = await db.product.updateMany({
    where: { slug },
    data: {
      seoTitle: fields.data.seoTitle || null,
      seoDescription: fields.data.seoDescription || null,
    },
  });
  if (!updated.count) redirect("/admin/products?status=missing");
  updateTag("catalog");
  revalidatePath("/shop/" + slug);
  redirect(editor + "&status=seo-saved#search-metadata");
}
export async function saveMerchandising(form: FormData) {
  const db = await adminDatabase();
  const slug = slugSchema.parse(form.get("slug"));
  const editor = "/admin/products?edit=" + slug;
  const parsed = merchandisingSchema.safeParse({
    homeOrder: form.get("homeOrder")
      ? Number(form.get("homeOrder"))
      : undefined,
    homeStory: form.get("homeStory") ?? "",
    rooms: Object.fromEntries(
      roomCollectionSamples
        .filter((sample) => form.get(sample + "-enabled") === "on")
        .map((sample) => [
          sample,
          {
            caption: form.get(sample + "-caption"),
            x: Number(form.get(sample + "-x")),
            y: Number(form.get(sample + "-y")),
            size: Number(form.get(sample + "-size")),
          },
        ]),
    ),
  });
  if (!parsed.success)
    redirect(editor + "&status=invalid-merchandising#merchandising");
  const saved = await db.product.updateMany({
    where: { slug },
    data: { merchandising: parsed.data },
  });
  if (!saved.count) redirect("/admin/products?status=missing");
  updateTag("catalog");
  revalidatePath("/admin/products");
  redirect(editor + "&status=merchandising#merchandising");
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
  updateTag("catalog");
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
  updateTag("catalog");
  revalidatePath("/", "layout");
  redirect("/admin/collections?status=saved");
}
export async function saveOrder(form: FormData) {
  const tx = await adminDatabase();
  const id = z.uuid().parse(form.get("id"));
  const status = z
    .enum(["SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"])
    .parse(form.get("status"));
  const tracking = z
    .string()
    .trim()
    .max(120)
    .parse(form.get("tracking") ?? "");
  const trackingUrl = z
    .string()
    .trim()
    .max(500)
    .refine((value) => {
      if (!value) return true;
      const link = URL.parse(value);
      return link?.protocol === "https:" && !link.username && !link.password;
    })
    .safeParse(form.get("trackingUrl") ?? "");
  if (!trackingUrl.success) redirect("/admin/orders?status=blocked");
  const saved = await tx.$transaction(async (db) => {
    await db.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
    const order = await db.order.findUnique({ where: { id } });
    if (!order) return false;
    if (status === "REFUNDED") {
      const reference = z
        .string()
        .trim()
        .min(2)
        .max(120)
        .safeParse(form.get("refundReference"));
      if (
        !order.paidAt ||
        order.refundedAt ||
        !reference.success ||
        !["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"].includes(
          order.status,
        ) ||
        form.get("refundConfirmed") !== "on"
      )
        return false;
      const refunded = await db.order.update({
        where: { id },
        data: {
          status,
          refundedAt: new Date(),
          refundReference: reference.data,
          paymentUrl: null,
        },
      });
      if (order.status !== "CANCELLED" && form.get("restock") === "on")
        await restoreOrderStock(db, order.items);
      await enqueueOrderMessage(db, refunded, "refunded");
      return true;
    }
    if (
      status === "SHIPPED" &&
      (order.status === "TEST_CONFIRMED" || order.status === "CONFIRMED")
    ) {
      const shipped = await db.order.update({
        where: { id },
        data: {
          status,
          trackingReference: tracking || null,
          trackingUrl: trackingUrl.data || null,
        },
      });
      if (order.status === "CONFIRMED")
        await enqueueOrderMessage(db, shipped, "confirmed");
      await enqueueOrderMessage(db, shipped, "shipped");
      return true;
    }
    if (status === "DELIVERED" && order.status === "SHIPPED") {
      if (
        order.paymentMethod === "CASH_ON_DELIVERY" &&
        form.get("cashCollected") !== "on"
      )
        return false;
      const delivered = await db.order.update({
        where: { id },
        data: {
          status,
          paidAt:
            order.paymentMethod === "CASH_ON_DELIVERY"
              ? new Date()
              : order.paidAt,
        },
      });
      await enqueueOrderMessage(db, delivered, "delivered");
      return true;
    }
    const unpaidReservation =
      order.status === "AWAITING_PAYMENT" &&
      !!order.paymentExpiresAt &&
      order.paymentExpiresAt < new Date() &&
      (!order.paymentOrderId || form.get("reconciled") === "on");
    if (
      status !== "CANCELLED" ||
      order.paidAt ||
      !(
        order.status === "TEST_CONFIRMED" ||
        order.status === "CONFIRMED" ||
        unpaidReservation
      )
    )
      return false;
    const cancelled = await db.order.update({
      where: { id },
      data: { status, paymentUrl: null },
    });
    await enqueueOrderMessage(db, cancelled, "cancelled");
    await restoreOrderStock(db, order.items);
    return true;
  });
  if (!saved) redirect("/admin/orders?status=blocked");
  updateTag("catalog");
  revalidatePath("/admin/orders");
  revalidatePath("/account");
}
