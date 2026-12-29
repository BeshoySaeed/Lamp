import { requireAdmin } from "@/lib/admin";
import { money } from "@/lib/catalog";
import {
  AdminTitle,
  Badge,
  Panel,
  adminDate,
  adminMeta,
  orderStatuses,
} from "@/components/admin/ui";
import { saveOrder } from "@/app/admin/actions";

export const metadata = adminMeta("Orders");
export default async function OrdersAdmin() {
  const db = await requireAdmin();
  const orders = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return (
    <>
      <AdminTitle
        title="Orders"
        description="Review recent orders and update fulfillment status."
      />
      <Panel title="Recent orders" caption="The 30 most recent orders.">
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
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <th scope="row">
                      #{o.id.slice(0, 8)}
                      <small>{adminDate.format(o.createdAt)}</small>
                    </th>
                    <td>{o.email}</td>
                    <td>{money(o.total)}</td>
                    <td>
                      <Badge tone={orderStatuses[o.status].tone}>
                        {orderStatuses[o.status].label}
                      </Badge>
                    </td>
                    <td>
                      {o.status === "TEST_CONFIRMED" && (
                        <form className="ops-order-action" action={saveOrder}>
                          <input type="hidden" name="id" value={o.id} />
                          <select name="status" aria-label="New status">
                            <option value="SHIPPED">Shipped</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                          <button className="ops-button">Update</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ops-empty">No orders recorded yet.</p>
        )}
      </Panel>
    </>
  );
}
