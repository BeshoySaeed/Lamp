import type { Order, Prisma, PrismaClient } from "@/generated/prisma/client";
import { money } from "@/lib/catalog";
import { checkoutOrigin } from "@/lib/egypt-delivery";
import { orderItemsSchema } from "@/lib/schema";
import { sendTransactionalEmail } from "@/lib/transactional-email";

type Event = "confirmed" | "shipped" | "delivered" | "cancelled" | "refunded";
type OrderForEmail = Pick<
  Order,
  | "id"
  | "email"
  | "total"
  | "currency"
  | "items"
  | "isTest"
  | "paymentMethod"
  | "trackingReference"
  | "trackingUrl"
>;

export async function enqueueOrderMessage(
  db: Pick<Prisma.TransactionClient, "orderMessage">,
  order: OrderForEmail,
  event: Event,
) {
  const origin = checkoutOrigin();
  if (order.isTest || !origin?.startsWith("https:")) return;
  const reference = order.id.slice(0, 8).toUpperCase();
  const number = "Vesper order " + reference;
  const subject = {
    confirmed: number + " confirmed",
    shipped: number + " has shipped",
    delivered: number + " delivered",
    cancelled: number + " cancelled",
    refunded: number + " refunded",
  }[event];
  const lines = [subject];
  if (event === "confirmed") {
    const items = orderItemsSchema.safeParse(order.items).data ?? [];
    lines.push(
      "",
      ...items.map(
        (item) =>
          item.name +
          " × " +
          item.quantity +
          " · " +
          money(item.unit * item.quantity, order.currency) +
          "\n" +
          item.configuration,
      ),
      "",
      (order.paymentMethod === "CASH_ON_DELIVERY"
        ? "Cash due at delivery "
        : "Total paid ") + money(order.total, order.currency),
    );
  }
  if (event === "shipped" && order.trackingReference)
    lines.push("", "Tracking reference " + order.trackingReference);
  if (event === "shipped" && order.trackingUrl)
    lines.push("", "Track your shipment " + order.trackingUrl);
  lines.push("", "Order help " + origin + "/contact");
  await db.orderMessage.createMany({
    data: {
      id: order.id + ":" + event,
      orderId: order.id,
      recipient: order.email,
      subject,
      body: lines.join("\n"),
    },
    skipDuplicates: true,
  });
}

export async function drainOrderMessages(
  db: Pick<PrismaClient, "orderMessage">,
  config: Parameters<typeof sendTransactionalEmail>[0],
  send = sendTransactionalEmail,
) {
  const now = new Date();
  const available: Prisma.OrderMessageWhereInput = {
    sentAt: null,
    failedAt: null,
    availableAt: { lte: now },
    OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
    AND: {
      OR: [
        { id: { not: { endsWith: ":shipped" } } },
        {
          order: {
            messages: {
              some: { id: { endsWith: ":confirmed" }, sentAt: { not: null } },
            },
          },
        },
      ],
    },
  };
  const messages = await db.orderMessage.findMany({
    where: available,
    take: 20,
    orderBy: { availableAt: "asc" },
  });
  let sent = 0;
  let failed = 0;
  for (const message of messages) {
    const lease = new Date(Date.now() + 30000);
    const claim = await db.orderMessage.updateMany({
      where: { ...available, id: message.id, attempts: message.attempts },
      data: { leaseUntil: lease, attempts: { increment: 1 } },
    });
    if (!claim.count) continue;
    const where = { id: message.id, leaseUntil: lease };
    try {
      await send(config, {
        to: message.recipient,
        subject: message.subject,
        text: message.body,
        idempotencyKey: message.id,
      });
      await db.orderMessage.updateMany({
        where,
        data: { sentAt: new Date(), leaseUntil: null },
      });
      sent++;
    } catch {
      const final = message.attempts + 1 >= 7;
      await db.orderMessage.updateMany({
        where,
        data: {
          leaseUntil: null,
          failedAt: final ? new Date() : null,
          availableAt: new Date(Date.now() + 60000 * 2 ** message.attempts),
        },
      });
      failed++;
    }
  }
  return { sent, failed };
}
