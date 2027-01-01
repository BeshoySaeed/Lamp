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
} from "@/lib/schema";
import { hashPasswordAsync } from "@/lib/password";
import {
  readCart,
  priceLines,
  liveProducts,
  checkoutQuote,
} from "@/lib/commerce";
import { readParts } from "@/lib/parts-store";
import {
  CheckoutError,
  priceCheckout,
  reserveCheckout,
  snapshotCheckout,
} from "@/lib/checkout-stock";
import { storeCurrency } from "@/lib/catalog";
import { paymentProvider } from "@/lib/payment";
import { rateLimit } from "@/lib/limit";
import { contactTopics } from "@/lib/contact-topics";
import {
  checkoutMessages,
  checkoutValidation,
  type CheckoutFeedback,
} from "@/lib/checkout-feedback";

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
      topic: z.enum(contactTopics).optional(),
      message: z.string().trim().min(10).max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (
    !input.success ||
    !(await rateLimit("contact", "all", 60)) ||
    !(await rateLimit("contact", input.data.email, 5))
  )
    redirect("/contact?status=error");
  try {
    if (db) await db.inquiry.create({ data: input.data });
    else
      localStore()
        .prepare("INSERT INTO records VALUES (?,?)")
        .run("contact:" + randomUUID(), JSON.stringify(input.data));
  } catch {
    redirect("/contact?status=unavailable");
  }
  redirect("/contact?status=sent");
}
export async function login(form: FormData) {
  if (!db || !process.env.AUTH_SECRET) redirect("/account?status=setup");
  try {
    await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      otp: form.get("otp") ?? "",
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
        passwordHash: await hashPasswordAsync(parsed.data.password),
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
export async function removeSavedLamp(form: FormData) {
  const slug = slugSchema.parse(form.get("slug"));
  const user = await currentUser();
  if (!db || !user) redirect("/account");
  await db.wishlist.deleteMany({
    where: { userId: user.id, productSlug: slug },
  });
  revalidatePath("/wishlist");
  revalidatePath("/shop/" + slug);
}
export async function checkout(
  _previous: CheckoutFeedback,
  form: FormData,
): Promise<CheckoutFeedback> {
  const input = checkoutSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return checkoutValidation(input.error, form);
  if (
    !(await rateLimit("checkout", "all", 100)) ||
    !(await rateLimit("checkout", input.data.email, 8))
  )
    return { message: checkoutMessages.limited };
  const { token, quote, email, discount, ...shipping } = input.data;
  const { id } = await readCart();
  if (!id) redirect("/cart");
  const user = await currentUser();
  const orderId = token;
  try {
    const provider = paymentProvider();
    if (db) {
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Cart" WHERE id = ${id} FOR UPDATE`;
        const existing = await tx.order.findUnique({
          where: { id: orderId },
          select: { email: true, checkoutCartId: true, userId: true },
        });
        if (existing) {
          if (
            existing.checkoutCartId !== id ||
            existing.email !== email ||
            existing.userId !== (user?.id ?? null)
          )
            throw Error("checkout token");
          return;
        }

        const priced = await priceCheckout(tx, id, quote);
        const { items, subtotal } = priced;
        const discountCode = discount?.trim().toUpperCase();
        const code = discountCode
          ? await tx.discount.findFirst({
              where: {
                code: discountCode,
                active: true,
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              },
            })
          : null;
        if (discountCode && !code) throw new CheckoutError("discount");
        await reserveCheckout(tx, priced);
        const total =
          subtotal -
          Math.round(
            (subtotal * Math.min(100, Math.max(0, code?.percent ?? 0))) / 100,
          );
        provider.confirm({ orderId, amount: total, currency: storeCurrency });
        await tx.order.create({
          data: {
            id: orderId,
            checkoutCartId: id,
            userId: user?.id,
            email,
            shipping,
            items: snapshotCheckout(items),
            currency: storeCurrency,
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
        if (previous) {
          const stored = JSON.parse(String(previous.value));
          if (stored.email !== email || stored.checkoutCartId !== id)
            throw Error("checkout token");
        }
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
          if (!current.length) throw new CheckoutError("changed");
          const items = priceLines(current, assets, parts);
          if (items.some((x) => !x.available)) throw Error("unavailable");
          if (checkoutQuote(items) !== quote)
            throw new CheckoutError("changed");
          const total = items.reduce((sum, x) => sum + x.unit * x.quantity, 0);
          provider.confirm({ orderId, amount: total, currency: storeCurrency });
          local.prepare("INSERT INTO records VALUES (?,?)").run(
            "order:" + orderId,
            JSON.stringify({
              email,
              items,
              total,
              currency: storeCurrency,
              checkoutCartId: id,
            }),
          );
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
  } catch (error) {
    if (error instanceof CheckoutError) {
      if (error.status === "discount")
        return { errors: { discount: checkoutMessages.discount } };
      if (error.status === "changed") revalidatePath("/checkout");
      return { message: checkoutMessages[error.status] };
    }
    return { message: checkoutMessages.unavailable };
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
