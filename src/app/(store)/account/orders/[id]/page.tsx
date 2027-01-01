import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/catalog";
import { configSchema, orderItemsSchema } from "@/lib/schema";
import { seo } from "@/lib/seo";
import { lampBuildHref } from "@/lib/lamp-build";
import { Breadcrumbs, PageIntro } from "@/components/site";
import Link from "@/components/activity-link";
import { resumeCardPayment } from "@/app/delivery-checkout-actions";

export const metadata = seo(
  "Order details",
  "Review your Vesper order.",
  "/account",
  null,
  true,
);

export default async function OrderDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = z.uuid().safeParse((await params).id).data;
  const user = await currentUser();
  if (!user) redirect("/account");
  if (!db || !id) notFound();
  const order = await db.order.findFirst({
    where: { id, userId: user.id },
    select: {
      status: true,
      paidAt: true,
      items: true,
      total: true,
      deliveryFee: true,
      currency: true,
      trackingReference: true,
      trackingUrl: true,
      paymentMethod: true,
      paymentUrl: true,
      paymentExpiresAt: true,
      paymentOrderId: true,
      isTest: true,
    },
  });
  if (!order) notFound();
  const reference = id.slice(0, 8).toUpperCase();
  const items = orderItemsSchema.safeParse(order.items).data ?? [];
  const buildSlugs = items
    .filter(({ config }) => configSchema.safeParse(config).success)
    .map(({ slug }) => slug);
  const editableLamps = new Set(
    buildSlugs.length
      ? (
          await db.product.findMany({
            where: {
              slug: { in: buildSlugs },
              active: true,
              customizable: true,
            },
            select: { slug: true },
          })
        ).map(({ slug }) => slug)
      : [],
  );
  const link =
    order.status === "AWAITING_PAYMENT" &&
    order.paymentExpiresAt &&
    order.paymentExpiresAt > new Date()
      ? order.paymentUrl
      : null;
  return (
    <div className="wrap page">
      <Breadcrumbs
        items={[
          { label: "Account", href: "/account" },
          { label: "Order " + reference },
        ]}
      />
      <PageIntro
        title={(order.isTest ? "Test order " : "Order ") + reference}
        description={order.status.toLowerCase().replaceAll("_", " ")}
      />
      <section aria-label="Order items">
        {items.map((item, index) => {
          const config = configSchema.safeParse(item.config).data;
          return (
            <div className="bag-line" key={index}>
              <div>
                <strong>
                  {item.name} × {item.quantity}
                </strong>
                <p>{item.configuration}</p>
                {config && editableLamps.has(item.slug) && (
                  <Link
                    className="arrow-link"
                    href={lampBuildHref("/studio", { slug: item.slug, config })}
                  >
                    Explore compatible parts for {item.name}
                  </Link>
                )}
              </div>
              <strong>
                {money(item.unit * item.quantity, order.currency)}
              </strong>
            </div>
          );
        })}
        {order.paymentMethod !== "TEST" && (
          <div className="subtotal">
            <span>Delivery</span>
            <strong>{money(order.deliveryFee, order.currency)}</strong>
          </div>
        )}
        <div className="subtotal">
          <span>Order total</span>
          <strong>{money(order.total, order.currency)}</strong>
        </div>
        {order.status === "REFUNDED" ? (
          <p>Full refund recorded</p>
        ) : (
          order.paidAt && <p>Payment received</p>
        )}
        {!order.paidAt &&
          order.paymentMethod === "CASH_ON_DELIVERY" &&
          order.status !== "CANCELLED" && <p>Cash due on delivery</p>}
        {order.trackingReference && (
          <p>Tracking reference {order.trackingReference}</p>
        )}
        <div className="actions">
          {(link ||
            (order.status === "AWAITING_PAYMENT" &&
              !order.paymentOrderId &&
              order.paymentExpiresAt &&
              order.paymentExpiresAt > new Date())) && (
            <form action={resumeCardPayment}>
              <input type="hidden" name="orderId" value={id} />
              <button className="button dark">Continue to Paymob</button>
            </form>
          )}
          <Link href="/contact" className="button outline">
            Get help with this order
          </Link>
          {order.trackingUrl && (
            <a
              href={order.trackingUrl}
              rel="noreferrer"
              className="button outline"
            >
              Track shipment
            </a>
          )}
        </div>
      </section>
    </div>
  );
}
