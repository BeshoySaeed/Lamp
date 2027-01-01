import Link from "@/components/activity-link";
import { requireAdmin } from "@/lib/admin";
import { money } from "@/lib/catalog";
import {
  AdminTitle,
  Badge,
  Feedback,
  Panel,
  adminDate,
  adminMeta,
  orderStatuses,
} from "@/components/admin/ui";
import { saveOrder } from "@/app/admin/actions";
import { z } from "zod";

export const metadata = adminMeta("Orders");
const addressFields = z.object({
  name: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  countryName: z.string().optional(),
  postal: z.string().optional(),
  phone: z.string().optional(),
});
const filters = ["all", "open", "paid", "cash", "pending"] as const;

export default async function OrdersAdmin({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; view?: string; page?: string }>;
}) {
  const db = await requireAdmin();
  const query = await searchParams;
  const parsed = z.enum(filters).safeParse(query.view);
  const view = parsed.data ?? "open";
  const page = Math.min(
    10000,
    Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1),
  );
  const orders = await db.order.findMany({
    where:
      view === "open"
        ? {
            status: {
              in: [
                "TEST_CONFIRMED",
                "CONFIRMED",
                "SHIPPED",
                "AWAITING_PAYMENT",
              ],
            },
          }
        : view === "paid"
          ? { paidAt: { not: null } }
          : view === "cash"
            ? { paymentMethod: "CASH_ON_DELIVERY" }
            : view === "pending"
              ? { status: "AWAITING_PAYMENT" }
              : {},
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * 30,
    take: 31,
  });
  return (
    <>
      <AdminTitle
        title="Orders"
        description="Review payment status, delivery details and fulfillment."
      />
      <Feedback
        message={
          query.status === "blocked"
            ? "The order was not updated. Check its payment and fulfillment status."
            : undefined
        }
        error
      />
      <nav className="actions" aria-label="Order filters">
        {filters.map((filter) => (
          <Link
            key={filter}
            href={"/admin/orders?view=" + filter}
            className="button outline"
            aria-current={view === filter ? "page" : undefined}
          >
            {filter === "pending"
              ? "Awaiting card payment"
              : filter[0].toUpperCase() + filter.slice(1)}
          </Link>
        ))}
      </nav>
      <Panel title="Orders">
        {orders.length ? (
          <div
            className="ops-table-wrap"
            role="region"
            tabIndex={0}
            aria-label="Orders table"
          >
            <table className="ops-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Total</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 30).map((o) => {
                  const shipping = addressFields.safeParse(o.shipping).data;
                  const canShip =
                    o.status === "TEST_CONFIRMED" || o.status === "CONFIRMED";
                  const canDeliver = o.status === "SHIPPED";
                  const canRelease =
                    o.status === "AWAITING_PAYMENT" &&
                    o.paymentExpiresAt &&
                    o.paymentExpiresAt < new Date();
                  const cash = o.paymentMethod === "CASH_ON_DELIVERY";
                  return (
                    <tr key={o.id}>
                      <th scope="row">
                        #{o.id.slice(0, 8)}
                        <small>
                          {adminDate.format(o.createdAt)}
                          {o.isTest && " · Test"}
                        </small>
                      </th>
                      <td>
                        {o.email}
                        {shipping && (
                          <details>
                            <summary>Delivery address</summary>
                            {[
                              shipping.name,
                              shipping.address,
                              shipping.city,
                              shipping.region,
                              shipping.postal,
                              shipping.countryName,
                              shipping.phone,
                            ]
                              .filter(Boolean)
                              .map((field, i) => (
                                <div key={i}>{field}</div>
                              ))}
                          </details>
                        )}
                      </td>
                      <td>
                        {money(o.total, o.currency)}
                        <small>
                          {cash
                            ? "Cash on delivery"
                            : o.paymentMethod === "PAYMOB_CARD"
                              ? "Paymob card"
                              : "Test"}
                        </small>
                      </td>
                      <td>
                        <Badge tone={orderStatuses[o.status].tone}>
                          {orderStatuses[o.status].label}
                        </Badge>
                        {o.status === "CANCELLED" && o.paidAt && (
                          <p role="status">
                            Paid after cancellation. Reconcile in Paymob.
                          </p>
                        )}
                        {o.trackingReference && (
                          <small>Tracking {o.trackingReference}</small>
                        )}
                        {o.trackingUrl && (
                          <a href={o.trackingUrl} rel="noreferrer">
                            Track shipment
                          </a>
                        )}
                        {o.paymentOrderId && (
                          <small>Paymob order {o.paymentOrderId}</small>
                        )}
                        {o.paymentTransactionId && (
                          <small>Transaction {o.paymentTransactionId}</small>
                        )}
                        {o.refundReference && (
                          <small>Refund reference {o.refundReference}</small>
                        )}
                      </td>
                      <td>
                        {canShip && (
                          <form className="ops-form" action={saveOrder}>
                            <input type="hidden" name="id" value={o.id} />
                            <select name="status" aria-label="New status">
                              <option value="SHIPPED">Shipped</option>
                              {!o.paidAt && (
                                <option value="CANCELLED">Cancelled</option>
                              )}
                            </select>
                            {o.paymentMethod !== "TEST" && (
                              <>
                                <label>
                                  Tracking reference (optional)
                                  <input name="tracking" maxLength={120} />
                                </label>
                                <label>
                                  Carrier tracking link (optional)
                                  <input
                                    name="trackingUrl"
                                    type="url"
                                    maxLength={500}
                                  />
                                </label>
                              </>
                            )}
                            <button className="ops-button">Update</button>
                          </form>
                        )}
                        {canDeliver && (
                          <form className="ops-form" action={saveOrder}>
                            <input type="hidden" name="id" value={o.id} />
                            <input
                              type="hidden"
                              name="status"
                              value="DELIVERED"
                            />
                            {cash && (
                              <label className="ops-check">
                                <input
                                  type="checkbox"
                                  name="cashCollected"
                                  required
                                />{" "}
                                Cash collected
                              </label>
                            )}
                            <button className="ops-button">
                              Mark delivered
                            </button>
                          </form>
                        )}
                        {canRelease && (
                          <form className="ops-form" action={saveOrder}>
                            <input type="hidden" name="id" value={o.id} />
                            <input
                              type="hidden"
                              name="status"
                              value="CANCELLED"
                            />
                            {o.paymentOrderId && (
                              <label className="ops-check">
                                <input
                                  type="checkbox"
                                  name="reconciled"
                                  required
                                />{" "}
                                I checked Paymob and confirmed this payment
                                expired unpaid
                              </label>
                            )}
                            <button className="ops-button">
                              Release stock
                            </button>
                          </form>
                        )}
                        {!!o.paidAt &&
                          !o.refundedAt &&
                          [
                            "CONFIRMED",
                            "SHIPPED",
                            "DELIVERED",
                            "CANCELLED",
                          ].includes(o.status) && (
                            <details>
                              <summary>Record full refund</summary>
                              <form className="ops-form" action={saveOrder}>
                                <input type="hidden" name="id" value={o.id} />
                                <input
                                  type="hidden"
                                  name="status"
                                  value="REFUNDED"
                                />
                                <label>
                                  Refund reference{" "}
                                  <input
                                    name="refundReference"
                                    minLength={2}
                                    maxLength={120}
                                    required
                                  />
                                </label>
                                <label className="ops-check">
                                  <input
                                    type="checkbox"
                                    name="refundConfirmed"
                                    required
                                  />{" "}
                                  Full refund already completed
                                </label>
                                {o.status !== "CANCELLED" && (
                                  <label className="ops-check">
                                    <input type="checkbox" name="restock" />{" "}
                                    Return these items and parts to saleable
                                    stock
                                  </label>
                                )}
                                <button className="ops-button">
                                  Record refund
                                </button>
                              </form>
                            </details>
                          )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ops-empty">No orders found.</p>
        )}
        {(page > 1 || orders.length > 30) && (
          <nav className="actions" aria-label="Order pages">
            {page > 1 && (
              <Link href={"?view=" + view + "&page=" + (page - 1)}>
                Previous
              </Link>
            )}
            <span>Page {page}</span>
            {orders.length > 30 && (
              <Link href={"?view=" + view + "&page=" + (page + 1)}>Next</Link>
            )}
          </nav>
        )}
      </Panel>
    </>
  );
}
