import type { PrismaClient, Prisma } from "@/generated/prisma/client";
import { restoreOrderStock } from "@/lib/checkout-stock";
import { enqueueOrderMessage } from "@/lib/order-messages";

export async function releaseUnopenedCardOrders(
  db: PrismaClient,
  now = new Date(),
) {
  const expired: Prisma.OrderWhereInput = {
    paymentMethod: "PAYMOB_CARD",
    status: "AWAITING_PAYMENT",
    paymentOrderId: null,
    paymentUrl: null,
    paidAt: null,
    paymentExpiresAt: { lte: now },
    OR: [
      { paymentSetupLeaseUntil: null },
      { paymentSetupLeaseUntil: { lte: now } },
    ],
  };
  const candidates = await db.order.findMany({
    where: expired,
    orderBy: { paymentExpiresAt: "asc" },
    take: 40,
    select: { id: true },
  });
  let released = 0;
  let failed = 0;
  for (const { id } of candidates) {
    try {
      const changed = await db.$transaction(async (tx) => {
        const result = await tx.order.updateMany({
          where: { ...expired, id },
          data: { status: "CANCELLED", paymentSetupLeaseUntil: null },
        });
        if (!result.count) return false;
        const cancelled = await tx.order.findUniqueOrThrow({ where: { id } });
        await restoreOrderStock(tx, cancelled.items);
        await enqueueOrderMessage(tx, cancelled, "cancelled");
        return true;
      });
      if (changed) released++;
    } catch (error) {
      failed++;
      console.warn("expired_card_order_release_failed", {
        orderId: id,
        error: error instanceof Error ? error.name : "Error",
        code:
          error instanceof Error && "code" in error ? error.code : undefined,
      });
    }
  }
  return { released, failed };
}
