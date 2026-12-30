import Link from "@/components/activity-link";
import { ArrowRight, Box, Mail, Plus, Shapes, ShoppingBag } from "lucide-react";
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

export const metadata = adminMeta("Admin dashboard");

export default async function Admin() {
  const db = await requireAdmin();
  const [products, parts, orders, messages, latest, stock] = await Promise.all([
    db.product.count({ where: { active: true } }),
    db.lampPart.count({ where: { active: true } }),
    db.order.count({
      where: {
        status: { in: ["TEST_CONFIRMED", "CONFIRMED", "AWAITING_PAYMENT"] },
      },
    }),
    db.inquiry.count(),
    db.order.findMany({ take: 5, orderBy: { createdAt: "desc" } }),
    db.lampPart.findMany({
      where: { active: true, stock: { lte: 5 } },
      orderBy: [{ stock: "asc" }, { name: "asc" }],
      take: 5,
    }),
  ]);
  const metrics = [
    {
      label: "Published products",
      value: products,
      icon: Box,
      href: "/admin/products",
    },
    {
      label: "Active lamp parts",
      value: parts,
      icon: Shapes,
      href: "/admin/parts",
    },
    {
      label: "Open orders",
      value: orders,
      icon: ShoppingBag,
      href: "/admin/orders",
    },
    {
      label: "Inbox messages",
      value: messages,
      icon: Mail,
      href: "/admin/inbox",
    },
  ];
  return (
    <>
      <AdminTitle
        title="Admin dashboard"
        description="Manage the Vesper catalog, shared lamp parts, and orders."
        action={
          <Link
            className="ops-button ops-primary"
            href="/admin/products?view=new"
          >
            <Plus size={18} aria-hidden="true" /> Add product
          </Link>
        }
      />
      <div className="ops-metrics">
        {metrics.map(({ label, value, icon: Icon, href }) => (
          <Link key={href} className="ops-metric" href={href}>
            <span className="ops-metric-top">
              <span className="ops-metric-icon">
                <Icon size={19} aria-hidden="true" />
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </span>
            <strong>{value}</strong>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="ops-overview">
        <Panel
          title="Recent orders"
          action={
            <Link className="ops-text-link" href="/admin/orders">
              View orders <ArrowRight size={16} aria-hidden="true" />
            </Link>
          }
        >
          {latest.length ? (
            <div
              className="ops-table-wrap"
              role="region"
              tabIndex={0}
              aria-label="Recent orders table"
            >
              <table className="ops-table">
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Date</th>
                    <th scope="col">Status</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {latest.map((o) => (
                    <tr key={o.id}>
                      <th scope="row">#{o.id.slice(0, 8)}</th>
                      <td>{adminDate.format(o.createdAt)}</td>
                      <td>
                        <Badge tone={orderStatuses[o.status].tone}>
                          {orderStatuses[o.status].label}
                        </Badge>
                      </td>
                      <td>{money(o.total, o.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ops-empty">
              <ShoppingBag size={25} aria-hidden="true" />
              <p>No orders yet</p>
              <span>New orders will appear here.</span>
            </div>
          )}
        </Panel>
        <Panel
          title="Low part stock"
          caption="Five units or fewer."
          action={
            <Link className="ops-text-link" href="/admin/parts">
              View parts <ArrowRight size={16} aria-hidden="true" />
            </Link>
          }
        >
          {stock.length ? (
            <ul className="ops-stock-list">
              {stock.map((p) => (
                <li key={p.id}>
                  <Link href={"/admin/parts?edit=" + encodeURIComponent(p.id)}>
                    {p.name}
                  </Link>
                  <Badge tone="warning">{p.stock} left</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <div className="ops-empty">
              <Shapes size={25} aria-hidden="true" />
              <p>Part stock looks good</p>
              <span>Low-stock parts will appear here.</span>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
