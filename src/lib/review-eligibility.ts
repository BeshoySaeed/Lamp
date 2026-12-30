import type { Prisma } from "@/generated/prisma/client";
import { egyptCheckoutMode } from "@/lib/egypt-delivery";

export async function hasShippedLamp(
  db: Pick<Prisma.TransactionClient, "order">,
  userId: string,
  slug: string,
) {
  return Boolean(
    await db.order.findFirst({
      where: {
        userId,
        status: { in: ["SHIPPED", "DELIVERED"] },
        ...(egyptCheckoutMode() === "live" && { isTest: false }),
        items: { array_contains: [{ slug }] },
      },
      select: { id: true },
    }),
  );
}
