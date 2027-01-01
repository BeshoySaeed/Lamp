import { db } from "@/lib/db";
import { checkoutOrigin, egyptCheckoutMode } from "@/lib/egypt-delivery";

export const dynamic = "force-dynamic";

export async function GET() {
  const strict =
    process.env.DEPLOYMENT_REQUIRE_DB === "1" ||
    process.env.PAYMENT_MODE === "egypt";
  let ready =
    !strict ||
    (!!db &&
      !!process.env.AUTH_SECRET &&
      !!checkoutOrigin()?.startsWith("https://") &&
      process.env.VESPER_LOCAL_ADMIN_SETUP !== "1" &&
      egyptCheckoutMode() !== "closed");
  try {
    if (ready && db) {
      await db.order.findFirst({
        select: {
          refundedAt: true,
          paymentSetupLeaseUntil: true,
          trackingUrl: true,
        },
      });
    }
  } catch {
    ready = false;
  }
  return Response.json(
    { status: ready ? "ready" : "unavailable" },
    {
      status: ready ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
