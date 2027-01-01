import { cookies } from "next/headers";
import Link from "@/components/activity-link";
import { db } from "@/lib/db";
import { localStore } from "@/lib/local";
import { money } from "@/lib/catalog";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { orderItemsSchema } from "@/lib/schema";
import { currentUser } from "@/auth";
import { cartCookie } from "@/lib/commerce";
import { resumeCardPayment } from "@/app/delivery-checkout-actions";

export const metadata = seo(
  "Order confirmation",
  "Your Vesper order receipt.",
  "/checkout/receipt",
  undefined,
  true,
);

export default async function Receipt({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const [jar, user, query] = await Promise.all([
    cookies(),
    currentUser(),
    searchParams,
  ]);
  const id = jar.get("vesper_receipt")?.value;
  const cartId = jar.get(cartCookie)?.value;
  const valid = id && /^[a-f\d-]{36}$/i.test(id);
  const record =
    valid && db
      ? await db.order.findUnique({
          where: { id },
          select: {
            total: true,
            items: true,
            currency: true,
            deliveryFee: true,
            isTest: true,
            paymentMethod: true,
            paymentUrl: true,
            paymentOrderId: true,
            paymentExpiresAt: true,
            checkoutCartId: true,
            userId: true,
            paidAt: true,
            status: true,
            trackingReference: true,
            trackingUrl: true,
          },
        })
      : null;
  const order =
    record &&
    (!record.checkoutCartId ||
      record.checkoutCartId === cartId ||
      (user && user.id === record.userId))
      ? record
      : valid && !db
        ? (() => {
            const local = JSON.parse(
              String(
                localStore()
                  .prepare("SELECT value FROM records WHERE key=?")
                  .get("order:" + id)?.value ?? "null",
              ),
            );
            if (
              !local ||
              (local.checkoutCartId && local.checkoutCartId !== cartId)
            )
              return null;
            return {
              total: Number(local.total),
              items: local.items as unknown,
              currency: String(local.currency ?? "USD"),
              deliveryFee: 0,
              isTest: true,
              paymentMethod: "TEST",
              status: "TEST_CONFIRMED",
              paymentUrl: null,
              paymentOrderId: null,
              paymentExpiresAt: null,
              paidAt: null,
              trackingReference: null,
              trackingUrl: null,
            };
          })()
        : null;
  const items = orderItemsSchema.safeParse(order?.items).data ?? [];
  const pending = order?.status === "AWAITING_PAYMENT";
  const cancelled = order?.status === "CANCELLED";
  const refunded = order?.status === "REFUNDED";
  const link =
    pending && order?.paymentExpiresAt && order.paymentExpiresAt > new Date()
      ? order.paymentUrl
      : null;
  const canPrepare =
    pending &&
    !order?.paymentOrderId &&
    !!order?.paymentExpiresAt &&
    order.paymentExpiresAt > new Date();
  const heading = !order
    ? "Order confirmation"
    : refunded
      ? "Order refunded"
      : cancelled
        ? "Order cancelled"
        : pending
          ? "Awaiting card payment"
          : order.isTest
            ? "Test order confirmed"
            : "Order confirmed";
  const description = !order
    ? "There is no recent receipt for this browser."
    : refunded
      ? "Vesper recorded a full refund for this order."
      : cancelled
        ? "Contact Vesper if you need help with this order."
        : pending
          ? canPrepare
            ? "Your order is saved. Continue to Paymob to pay by card."
            : "Your order will be confirmed after Paymob verifies the payment."
          : order.isTest
            ? "Your order was saved in test mode. No charge was made."
            : order.paymentMethod === "CASH_ON_DELIVERY" && !order.paidAt
              ? "Pay the order total in cash when your order arrives."
              : "Your payment has been confirmed.";
  return (
    <div className="wrap page">
      <PageIntro title={heading} description={description} />
      {query.payment === "unavailable" && pending && (
        <p role="alert">
          Paymob is temporarily unavailable. Try again or contact Vesper about
          your order.
        </p>
      )}
      {order && (
        <section aria-labelledby="receipt-order">
          <h2 id="receipt-order">Order {id?.slice(0, 8).toUpperCase()}</h2>
          {items.map((item, index) => (
            <div className="bag-line" key={index}>
              <div>
                <strong>
                  {item.name} × {item.quantity}
                </strong>
                <p>{item.configuration}</p>
              </div>
              <strong>
                {money(item.unit * item.quantity, order.currency)}
              </strong>
            </div>
          ))}
          {order.paymentMethod !== "TEST" && (
            <div className="subtotal">
              <span>Delivery</span>
              <strong>
                {order.deliveryFee === 0
                  ? "Free"
                  : money(order.deliveryFee, order.currency)}
              </strong>
            </div>
          )}
          <div className="subtotal">
            <span>{order.isTest ? "Test order total" : "Order total"}</span>
            <strong>{money(order.total, order.currency)}</strong>
          </div>
          {order.trackingReference && (
            <p>Tracking reference {order.trackingReference}</p>
          )}
          {order.trackingUrl && (
            <a href={order.trackingUrl} rel="noreferrer" className="arrow-link">
              Track shipment
            </a>
          )}
          {pending && (
            <div className="actions">
              {canPrepare && (
                <form action={resumeCardPayment}>
                  <button className="button dark">Continue to Paymob</button>
                </form>
              )}
              {link && (
                <a href={link} className="button dark" rel="noreferrer">
                  Return to Paymob
                </a>
              )}
              <form action="/checkout/receipt" method="get">
                <button className="button outline">Check payment status</button>
              </form>
              {!link && (
                <Link className="arrow-link" href="/contact">
                  Contact Vesper about your order
                </Link>
              )}
            </div>
          )}
        </section>
      )}
      <div className="actions">
        <Link href="/shop" className="arrow-link">
          Continue exploring
        </Link>
        {user && (
          <Link href="/account" className="arrow-link">
            View your orders
          </Link>
        )}
      </div>
    </div>
  );
}
