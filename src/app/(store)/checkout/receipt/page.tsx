import { cookies } from "next/headers";
import Link from "@/components/activity-link";
import { db } from "@/lib/db";
import { localStore } from "@/lib/local";
import { money } from "@/lib/catalog";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Order confirmation",
  "Your Vesper test order receipt.",
  "/checkout/receipt",
  undefined,
  true,
);
export default async function Receipt() {
  const id = (await cookies()).get("vesper_receipt")?.value;
  const order =
    id && /^[a-f\d-]{36}$/i.test(id)
      ? db
        ? await db.order.findUnique({ where: { id }, select: { total: true } })
        : JSON.parse(
            String(
              localStore()
                .prepare("SELECT value FROM records WHERE key=?")
                .get("order:" + id)?.value ?? "null",
            ),
          )
      : null;
  return (
    <div className="wrap page">
      <PageIntro
        title={order ? "Test order confirmed" : "Order confirmation"}
        description={
          order
            ? "Your order was saved in test mode. No charge was made."
            : "There is no recent receipt for this browser."
        }
      />
      {order && (
        <p>
          Order {id?.slice(0, 8).toUpperCase()} · {money(order.total)}
        </p>
      )}
      <Link href="/shop" className="arrow-link">
        Continue exploring
      </Link>
    </div>
  );
}
