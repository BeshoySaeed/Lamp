"use server";
import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { AuthError } from "next-auth";
import { currentUser, signIn, signOut } from "@/auth";
import { db } from "@/lib/db";
import { localStore } from "@/lib/local";
import {
  accountSchema,
  checkoutSchema,
  emailSchema,
  cartSchema,
  slugSchema,
  configSchema,
} from "@/lib/schema";
import { hashPassword } from "@/lib/password";
import { readCart, priceLines, liveProducts } from "@/lib/commerce";
import { readParts } from "@/lib/parts-store";
import { lockCartReferences } from "@/lib/catalog-locks";
import { demand } from "@/lib/part-stock";
import { paymentProvider } from "@/lib/payment";
import { rateLimit } from "@/lib/limit";

export async function subscribe(form: FormData) {
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success || !(await rateLimit("newsletter", "all", 120)))
    redirect("/?newsletter=error#newsletter");
  if (db)
    await db.newsletterSubscription.upsert({
      where: { email: email.data },
      create: { email: email.data },
      update: {},
    });
  else
    localStore()
      .prepare("INSERT OR IGNORE INTO records VALUES (?,?)")
      .run("newsletter:" + email.data, email.data);
  redirect("/?newsletter=joined#newsletter");
}
export async function contact(form: FormData) {
  const input = z
    .object({
      email: emailSchema,
      message: z.string().trim().min(10).max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (
    !input.success ||
    !(await rateLimit("contact", "all", 60)) ||
    !(await rateLimit("contact", input.data.email, 5))
  )
    redirect("/contact?status=error");
  if (db) await db.inquiry.create({ data: input.data });
  else
    localStore()
      .prepare("INSERT INTO records VALUES (?,?)")
      .run("contact:" + randomUUID(), JSON.stringify(input.data));
  redirect("/contact?status=sent");
}
export async function login(form: FormData) {
  if (!db || !process.env.AUTH_SECRET) redirect("/account?status=setup");
  try {
    await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) redirect("/account?status=invalid");
    throw error;
  }
  const { email } = accountSchema.parse(Object.fromEntries(form));
  const user = await db.user.findUnique({
    where: { email },
    select: { role: true },
  });
  redirect(user?.role === "ADMIN" ? "/account" : "/");
}
export async function register(form: FormData) {
  if (!db || !process.env.AUTH_SECRET) redirect("/account?status=setup");
  const parsed = accountSchema
    .extend({ name: z.string().trim().min(2).max(90) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success || !(await rateLimit("register", "all", 40)))
    redirect("/account?status=invalid");
  try {
    await db.user.create({
      data: {
        email: parsed.data.email,
        name: parsed.data.name,
        passwordHash: hashPassword(parsed.data.password),
      },
    });
  } catch {
    redirect("/account?status=invalid");
  }
  await login(form);
}
export async function logout() {
  await signOut({ redirectTo: "/" });
}
export async function toggleWishlist(form: FormData) {
  const slug = slugSchema.parse(form.get("slug"));
  const user = await currentUser();
  if (!db || !user) redirect("/account");
  const id = { userId: user.id, productSlug: slug };
  await db.$transaction(async (tx) => {
    const [product] = await tx.$queryRaw<
      { active: boolean }[]
    >`SELECT active FROM "Product" WHERE slug = ${slug} FOR SHARE`;
    if (!product) return;
    const result = await tx.wishlist.deleteMany({ where: id });
    if (!result.count && product.active) {
      await tx.wishlist.upsert({
        where: { userId_productSlug: id },
        create: id,
        update: {},
      });
    }
  });
  revalidatePath("/wishlist");
  revalidatePath("/shop/" + slug);
}
export async function checkout(form: FormData) {
  const input = checkoutSchema.safeParse(Object.fromEntries(form));
  if (
    !input.success ||
    !(await rateLimit("checkout", "all", 100)) ||
    !(await rateLimit("checkout", input.data.email, 8))
  )
    redirect("/checkout?status=invalid");
  const { token, email, discount, ...shipping } = input.data;
  const { id, lines } = await readCart();
  if (!id) redirect("/cart");
  const user = await currentUser();
  const orderId = token;
  const provider = paymentProvider();
  try {
    if (db) {
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Cart" WHERE id = ${id} FOR UPDATE`;
        const existing = await tx.order.findUnique({
          where: { id: orderId },
          select: { email: true },
        });
        if (existing) {
          if (existing.email !== email) throw Error("checkout token");
          return;
        }

        const stored = await tx.cart.findUnique({ where: { id } });
        const current = cartSchema.parse(stored?.items ?? []);
        if (!current.length) throw Error("empty");
        await lockCartReferences(tx, current, "checkout");
        const skus = [...new Set(current.map((x) => x.slug))].sort();
        const rows = await tx.product.findMany({
          where: { active: true, slug: { in: skus } },
          include: {
            inventory: true,
            images: { orderBy: { position: "asc" }, take: 1 },
          },
        });
        const items = priceLines(
          current,
          rows.map((p) => ({
            ...p,
            image: p.images[0]?.url ?? "/images/detail.webp",
            stock: p.inventory?.quantity ?? 0,
            config: configSchema.parse(p.config),
          })),
          await readParts(tx),
        );
        if (items.some((x) => !x.available)) throw Error("unavailable");
        for (const [partId, quantity] of demand(items)) {
          const reserve = await tx.lampPart.updateMany({
            where: { id: partId, active: true, stock: { gte: quantity } },
            data: { stock: { decrement: quantity } },
          });
          if (reserve.count !== 1) throw Error("unavailable");
        }
        for (const slug of skus) {
          const quantity = items
            .filter((x) => x.slug === slug)
            .reduce((sum, x) => sum + x.quantity, 0);
          const reserve = await tx.inventory.updateMany({
            where: { productSlug: slug, quantity: { gte: quantity } },
            data: { quantity: { decrement: quantity } },
          });
          if (reserve.count !== 1) throw Error("unavailable");
        }
        const code = discount
          ? await tx.discount.findFirst({
              where: {
                code: discount.trim().toUpperCase(),
                active: true,
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              },
            })
          : null;
        const subtotal = items.reduce((sum, p) => sum + p.unit * p.quantity, 0);
        const total =
          subtotal -
          Math.round(
            (subtotal * Math.min(100, Math.max(0, code?.percent ?? 0))) / 100,
          );
        await provider.confirm({ orderId, amount: total, currency: "USD" });
        await tx.order.create({
          data: {
            id: orderId,
            userId: user?.id,
            email,
            shipping,
            items: items.map(({ image, ...item }) => ({
              ...item,
              image: image ?? null,
            })),
            total,
          },
        });
        await tx.cart.update({ where: { id }, data: { items: [] } });
      });
    } else {
      const [assets, parts] = await Promise.all([liveProducts(), readParts()]);
      const local = localStore();
      local.exec("BEGIN IMMEDIATE");
      try {
        const previous = local
          .prepare("SELECT value FROM records WHERE key=?")
          .get("order:" + orderId);
        if (previous && JSON.parse(String(previous.value)).email !== email)
          throw Error("checkout token");
        if (!previous) {
          const current = cartSchema.parse(
            JSON.parse(
              String(
                local
                  .prepare("SELECT value FROM records WHERE key=?")
                  .get("cart:" + id)?.value ?? "[]",
              ),
            ),
          );
          if (!lines.length || !current.length) throw Error("empty");
          const items = priceLines(current, assets, parts);
          if (items.some((x) => !x.available)) throw Error("unavailable");
          const total = items.reduce((sum, x) => sum + x.unit * x.quantity, 0);
          await provider.confirm({ orderId, amount: total, currency: "USD" });
          local
            .prepare("INSERT INTO records VALUES (?,?)")
            .run("order:" + orderId, JSON.stringify({ email, items, total }));
          local
            .prepare("UPDATE records SET value=? WHERE key=?")
            .run("[]", "cart:" + id);
        }
        local.exec("COMMIT");
      } catch (error) {
        local.exec("ROLLBACK");
        throw error;
      }
    }
  } catch {
    redirect("/checkout?status=unavailable");
  }
  updateTag("catalog");
  (await cookies()).set("vesper_receipt", orderId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https:") ?? false,
    path: "/",
    maxAge: 3600,
  });
  redirect("/checkout/receipt");
}
