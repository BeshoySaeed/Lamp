"use server";

import { cookies } from "next/headers";
import { createHmac } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { readCart } from "@/lib/commerce";
import { checkoutSchema } from "@/lib/schema";
import {
  CheckoutError,
  priceCheckout,
  reserveCheckout,
  snapshotCheckout,
} from "@/lib/checkout-stock";
import { checkoutOrigin, egyptCheckoutMode } from "@/lib/egypt-delivery";
import { paymobConfig, startPaymobPayment } from "@/lib/paymob";
import { rateLimit } from "@/lib/limit";

const orderInput = checkoutSchema.omit({ discount: true }).extend({
  postal: z.string().trim().max(16),
  country: z.string().regex(/^[A-Z]{2}$/),
  deliveryCity: z.string().max(40),
  region: z.string().trim().max(80),
  phone: z.string().trim().max(30),
  deliveryFee: z
    .string()
    .regex(/^\d{1,8}$/)
    .transform(Number),
  method: z.enum(["CASH_ON_DELIVERY", "PAYMOB_CARD"]),
});

export async function placeDeliveryOrder(form: FormData) {
  const mode = egyptCheckoutMode();
  if (!db || (mode !== "sandbox" && mode !== "live"))
    redirect("/checkout?status=payment");
  const input = orderInput.safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/checkout?status=invalid");

  const {
    token,
    quote,
    email,
    method,
    deliveryFee,
    deliveryCity,
    country,
    ...address
  } = input.data;
  let phone = address.phone.replace(/[\s()-]/g, "");
  if (country === "EG" && /^01[0125]\d{8}$/.test(phone)) phone = "+2" + phone;
  if (
    !/^\+[1-9]\d{7,14}$/.test(phone) ||
    (country === "EG" && !/^\+201[0125]\d{8}$/.test(phone))
  )
    redirect("/checkout?status=invalid");
  const user = await currentUser();
  const { id } = await readCart();
  if (!id) redirect("/cart");
  const phoneKey =
    process.env.AUTH_SECRET &&
    createHmac("sha256", process.env.AUTH_SECRET).update(phone).digest("hex");
  if (
    !(await rateLimit("delivery-order", id, 12)) ||
    (phoneKey && !(await rateLimit("delivery-phone", phoneKey, 8)))
  )
    redirect("/checkout?status=invalid");

  const isTest = mode === "sandbox";
  const card = method === "PAYMOB_CARD";
  const paymob = card ? paymobConfig(isTest) : null;
  if (card && !paymob) redirect("/checkout?status=payment");

  let destination: string | null = null;
  try {
    destination = await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Cart" WHERE id = ${id} FOR UPDATE`;
        const previous = await tx.order.findUnique({ where: { id: token } });
        if (previous) {
          if (
            previous.checkoutCartId !== id ||
            previous.email !== email ||
            previous.userId !== (user?.id ?? null) ||
            previous.paymentMethod !== method
          )
            throw Error("Order mismatch");
          return previous.status === "AWAITING_PAYMENT" &&
            previous.paymentExpiresAt &&
            previous.paymentExpiresAt > new Date()
            ? previous.paymentUrl
            : null;
        }

        await tx.$queryRaw`SELECT code FROM "DeliveryCountry" WHERE code = ${country} FOR SHARE`;
        const market = await tx.deliveryCountry.findUnique({
          where: { code: country },
        });
        if (!market?.active || !(card ? market.card : market.cash))
          throw new CheckoutError("delivery");
        let fee = market.defaultFee;
        let { city, region } = address;
        if (deliveryCity) {
          await tx.$queryRaw`SELECT id FROM "DeliveryCity" WHERE id = ${deliveryCity} FOR SHARE`;
          const area = await tx.deliveryCity.findUnique({
            where: { id: deliveryCity },
          });
          if (!area?.active || area.countryCode !== country)
            throw new CheckoutError("delivery");
          ({ city, region, fee } = area);
        } else {
          const override = await tx.deliveryCity.findFirst({
            where: {
              countryCode: country,
              city: { equals: city, mode: "insensitive" },
            },
            select: { id: true },
          });
          if (override) throw new CheckoutError("delivery");
        }
        if (fee == null || fee !== deliveryFee)
          throw new CheckoutError("delivery");

        const priced = await priceCheckout(tx, id, quote);
        const total = priced.subtotal + fee;
        if (total <= 0 || total > 2147483647)
          throw new CheckoutError("payment");
        await reserveCheckout(tx, priced);
        const shipping = {
          ...address,
          city,
          region,
          phone,
          country,
          countryName: market.name,
        };
        const payment = paymob
          ? await startPaymobPayment(paymob, {
              ...shipping,
              id: token,
              total,
              email,
            })
          : null;
        await tx.order.create({
          data: {
            id: token,
            checkoutCartId: id,
            userId: user?.id,
            email,
            shipping,
            items: snapshotCheckout(priced.items),
            total,
            currency: "EGP",
            deliveryFee: fee,
            isTest,
            paymentMethod: method,
            paymentIntegrationId: paymob?.integrationId,
            ...payment,
            status: card ? "AWAITING_PAYMENT" : "CONFIRMED",
          },
        });
        await tx.cart.update({ where: { id }, data: { items: [] } });
        return payment?.paymentUrl ?? null;
      },
      { timeout: 12000 },
    );
  } catch (error) {
    if (error instanceof CheckoutError)
      redirect("/checkout?status=" + error.status);
    redirect("/checkout?status=" + (card ? "payment" : "unavailable"));
  }
  updateTag("catalog");
  revalidatePath("/admin/orders");
  (await cookies()).set("vesper_receipt", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 3600,
    secure: checkoutOrigin()?.startsWith("https:") ?? false,
  });
  redirect(destination ?? "/checkout/receipt");
}
