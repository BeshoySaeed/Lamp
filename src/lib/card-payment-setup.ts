import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { startPaymobPayment } from "@/lib/paymob";

const addressSchema = z.object({
  name: z.string(),
  city: z.string(),
  region: z.string(),
  address: z.string(),
  country: z.string(),
  phone: z.string(),
  postal: z.string(),
});

export async function prepareCardPayment(
  db: Pick<PrismaClient, "order">,
  id: string,
  config: Parameters<typeof startPaymobPayment>[0],
  createIntention = startPaymobPayment,
) {
  const order = await db.order.findUnique({ where: { id } });
  const now = new Date();
  if (
    !order ||
    order.status !== "AWAITING_PAYMENT" ||
    order.paymentMethod !== "PAYMOB_CARD" ||
    order.paymentIntegrationId !== config.integrationId ||
    !order.paymentExpiresAt ||
    order.paymentExpiresAt <= now
  )
    return null;
  if (order.paymentOrderId) return order.paymentUrl;
  const shipping = addressSchema.safeParse(order.shipping);
  if (!shipping.success) return null;

  const lease = new Date(now.getTime() + 30000);
  const claimed = await db.order.updateMany({
    where: {
      id,
      status: "AWAITING_PAYMENT",
      paymentOrderId: null,
      paymentExpiresAt: { gt: now },
      OR: [
        { paymentSetupLeaseUntil: null },
        { paymentSetupLeaseUntil: { lte: now } },
      ],
    },
    data: { paymentSetupLeaseUntil: lease },
  });
  if (!claimed.count) return null;
  const claim = {
    id,
    status: "AWAITING_PAYMENT" as const,
    paymentSetupLeaseUntil: lease,
  };
  try {
    const intent = await createIntention(config, {
      ...shipping.data,
      id,
      total: order.total,
      email: order.email,
      reference: id + "-" + randomUUID(),
    });
    const saved = await db.order.updateMany({
      where: claim,
      data: { ...intent, paymentSetupLeaseUntil: null },
    });
    return saved.count ? intent.paymentUrl : null;
  } catch (error) {
    console.warn("card_setup_failed", {
      orderId: id,
      type: error instanceof Error ? error.name : "Error",
    });
    await db.order.updateMany({
      where: claim,
      data: { paymentSetupLeaseUntil: null },
    });
    return null;
  }
}
