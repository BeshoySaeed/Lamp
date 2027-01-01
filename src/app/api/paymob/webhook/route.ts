import { db } from "@/lib/db";
import { isCompletedCardSale, verifyPaymobTransaction } from "@/lib/paymob";
import { enqueueOrderMessage } from "@/lib/order-messages";

const maxPayload = 256 * 1024;

export async function POST(request: Request) {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  if (!db || !secret) return new Response(null, { status: 503 });
  const signature = new URL(request.url).searchParams.get("hmac");
  if (!signature || !/^[a-f\d]{128}$/i.test(signature))
    return new Response(null, { status: 401 });
  if (Number(request.headers.get("content-length")) > maxPayload)
    return new Response(null, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  let body: unknown;
  try {
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxPayload) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return new Response(null, { status: 400 });
  }
  if ((body as { type?: unknown } | null)?.type === "TOKEN")
    return new Response(null, { status: 204 });
  const data = verifyPaymobTransaction(body, signature, secret);
  if (!data) return new Response(null, { status: 401 });
  if (!isCompletedCardSale(data)) return new Response(null, { status: 204 });
  const order = await db.order.findUnique({
    where: { paymentOrderId: data.order.id },
    select: {
      id: true,
      currency: true,
      total: true,
      paymentMethod: true,
      paymentIntegrationId: true,
    },
  });
  if (
    !order ||
    order.paymentMethod !== "PAYMOB_CARD" ||
    order.currency !== data.currency ||
    order.total !== data.amount_cents ||
    order.paymentIntegrationId !== data.integration_id
  )
    return new Response(null, { status: 409 });
  await db.$transaction(async (tx) => {
    const result = await tx.order.updateMany({
      where: { id: order.id, status: "AWAITING_PAYMENT", paidAt: null },
      data: {
        status: "CONFIRMED",
        paidAt: new Date(),
        paymentTransactionId: data.id,
        paymentUrl: null,
      },
    });
    if (result.count) {
      const saved = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
      });
      await enqueueOrderMessage(tx, saved, "confirmed");
    } else {
      // Record funds received after a verified manual release for reconciliation.
      await tx.order.updateMany({
        where: { id: order.id, status: "CANCELLED", paidAt: null },
        data: {
          paidAt: new Date(),
          paymentTransactionId: data.id,
          paymentUrl: null,
        },
      });
    }
  });
  return new Response(null, { status: 204 });
}
