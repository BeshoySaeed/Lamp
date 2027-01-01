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
import { paymobConfig } from "@/lib/paymob";
import { prepareCardPayment } from "@/lib/card-payment-setup";
import { enqueueOrderMessage } from "@/lib/order-messages";
import { cartCookie } from "@/lib/commerce";
import { rateLimit } from "@/lib/limit";
import {
  checkoutMessages,
  checkoutPhoneError,
  checkoutValidation,
  type CheckoutFeedback,
  type CheckoutField,
} from "@/lib/checkout-feedback";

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

class DeliveryInputError extends Error {
  constructor(readonly field: CheckoutField, message: string) {
    super(message);
  }
}

export async function placeDeliveryOrder(
  _previous: CheckoutFeedback,
  form: FormData,
): Promise<CheckoutFeedback> {
  const mode = egyptCheckoutMode();
  if (!db || (mode !== "sandbox" && mode !== "live"))
    return { message: checkoutMessages.payment };
  const countryCode = form.get("country");
  const enteredPhone = form.get("phone");
  let phone = typeof enteredPhone === "string" ? enteredPhone.replace(/[\s()-]/g, "") : "";
  if (countryCode === "EG" && /^01[0125]\d{8}$/.test(phone)) phone = "+2" + phone;
  const phoneError =
    !/^\+[1-9]\d{7,14}$/.test(phone) ||
    (countryCode === "EG" && !/^\+201[0125]\d{8}$/.test(phone))
      ? checkoutPhoneError(countryCode)
      : undefined;
  const input = orderInput.safeParse(Object.fromEntries(form));
  if (!input.success) {
    const feedback = checkoutValidation(input.error, form, true);
    if (phoneError && !feedback.errors?.phone)
      feedback.errors = { ...feedback.errors, phone: phoneError };
    return feedback;
  }
  if (phoneError) return { errors: { phone: phoneError } };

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
    return { message: checkoutMessages.limited };

  const isTest = mode === "sandbox";
  const card = method === "PAYMOB_CARD";
  const paymob = card ? paymobConfig(isTest) : null;
  if (card && !paymob) return { errors: { method: checkoutMessages.payment } };

  try {
    await db.$transaction(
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
          return;
        }

        await tx.$queryRaw`SELECT code FROM "DeliveryCountry" WHERE code = ${country} FOR SHARE`;
        const market = await tx.deliveryCountry.findUnique({
          where: { code: country },
        });
        if (!market?.active)
          throw new DeliveryInputError("country", "Choose a country where delivery is available.");
        if (!(card ? market.card : market.cash))
          throw new DeliveryInputError("method", "Choose a payment method available in this country.");
        let fee = market.defaultFee;
        let { city, region } = address;
        if (deliveryCity) {
          await tx.$queryRaw`SELECT id FROM "DeliveryCity" WHERE id = ${deliveryCity} FOR SHARE`;
          const area = await tx.deliveryCity.findUnique({
            where: { id: deliveryCity },
          });
          if (!area?.active || area.countryCode !== country)
            throw new DeliveryInputError("deliveryCity", "Choose an available delivery city or district.");
          ({ city, region, fee } = area);
        } else {
          const override = await tx.deliveryCity.findFirst({
            where: {
              countryCode: country,
              city: { equals: city, mode: "insensitive" },
            },
            select: { id: true },
          });
          if (override)
            throw new DeliveryInputError("city", "Choose this city from the delivery city or district list if available.");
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
        const saved = await tx.order.create({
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
            paymentExpiresAt: card
              ? new Date(Date.now() + 15 * 60 * 1000)
              : null,
            status: card ? "AWAITING_PAYMENT" : "CONFIRMED",
          },
        });
        if (!card) await enqueueOrderMessage(tx, saved, "confirmed");
        await tx.cart.update({ where: { id }, data: { items: [] } });
      },
      { timeout: 12000 },
    );
  } catch (error) {
    if (error instanceof DeliveryInputError)
      return { errors: { [error.field]: error.message } };
    if (error instanceof CheckoutError) {
      if (error.status === "changed" || error.status === "delivery")
        revalidatePath("/checkout");
      return { message: checkoutMessages[error.status] };
    }
    return {
      message: card ? checkoutMessages.payment : checkoutMessages.unavailable,
    };
  }
  updateTag("catalog");
  revalidatePath("/admin/orders");
  (await cookies()).set("vesper_receipt", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 3600,
    secure: checkoutOrigin()?.startsWith("https:") ?? false,
  });
  const destination = paymob
    ? await prepareCardPayment(db, token, paymob).catch(() => null)
    : null;
  redirect(destination ?? "/checkout/receipt");
}

export async function resumeCardPayment(form: FormData) {
  const [jar, user] = await Promise.all([cookies(), currentUser()]);
  const requestedId = z.uuid().safeParse(form.get("orderId")).data;
  const id =
    requestedId ?? z.uuid().safeParse(jar.get("vesper_receipt")?.value).data;
  const cartId = jar.get(cartCookie)?.value;
  const mode = egyptCheckoutMode();
  if (!db || !id || (mode !== "live" && mode !== "sandbox"))
    redirect("/checkout/receipt");
  const order = await db.order.findUnique({
    where: { id },
    select: { checkoutCartId: true, userId: true, isTest: true },
  });
  if (
    !order ||
    order.isTest !== (mode === "sandbox") ||
    !(
      (user && order.userId === user.id) ||
      (!requestedId && cartId && order.checkoutCartId === cartId)
    )
  )
    redirect("/checkout/receipt");
  if (requestedId)
    jar.set("vesper_receipt", id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 3600,
      secure: checkoutOrigin()?.startsWith("https:") ?? false,
    });
  const config = paymobConfig(order.isTest);
  const destination = config
    ? await prepareCardPayment(db, id, config).catch(() => null)
    : null;
  redirect(destination ?? "/checkout/receipt?payment=unavailable");
}
