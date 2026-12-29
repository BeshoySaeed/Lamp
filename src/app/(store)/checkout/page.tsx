import { randomUUID } from "node:crypto";
import Link from "@/components/activity-link";
import { ArrowUpRight } from "lucide-react";
import { checkout } from "@/app/actions";
import { cartSummary } from "@/lib/commerce";
import { money } from "@/lib/catalog";
import { Breadcrumbs, PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
export const metadata = seo(
  "Checkout",
  "Review and submit your Vesper test order.",
  "/checkout",
  undefined,
  true,
);
export default async function Checkout({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [data, query, user] = await Promise.all([
    cartSummary(),
    searchParams,
    currentUser(),
  ]);
  return (
    <div className="wrap page">
      <Breadcrumbs
        items={[{ label: "Bag", href: "/cart" }, { label: "Checkout" }]}
      />
      <PageIntro
        title="Checkout"
        description="Test checkout. No payment will be collected."
      />
      {query.status && (
        <p role="alert">
          {query.status === "invalid"
            ? "Check the shipping details and try again."
            : "Your order could not be placed. Review the items in your bag and try again."}
        </p>
      )}
      {data.items.length ? (
        <div className="detail-grid">
          <form action={checkout} className="stack-form">
            <input type="hidden" name="token" value={randomUUID()} />
            <label>
              Full name
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                defaultValue={user?.name}
              />
            </label>
            <label>
              Email
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue={user?.email}
              />
            </label>
            <label>
              Street address
              <input
                name="address"
                required
                minLength={5}
                maxLength={180}
                autoComplete="street-address"
              />
            </label>
            <label>
              City
              <input
                name="city"
                required
                minLength={2}
                maxLength={100}
                autoComplete="address-level2"
              />
            </label>
            <label>
              Postal code
              <input
                name="postal"
                required
                minLength={3}
                maxLength={15}
                autoComplete="postal-code"
              />
            </label>
            {!!db && (
              <label>
                Discount code (optional)
                <input name="discount" maxLength={32} />
              </label>
            )}
            <button
              className="button dark"
              disabled={data.items.some((x) => !x.available)}
            >
              Place test order <ArrowUpRight size={16} />
            </button>
          </form>
          <section>
            <h2>Order summary</h2>
            {data.items.map((x) => (
              <div
                className="bag-line"
                key={x.slug + Object.values(x.config).join("/")}
              >
                <div>
                  <strong>
                    {x.name} × {x.quantity}
                  </strong>
                  <p>{x.configuration}</p>
                  {!x.available && <p>Currently unavailable</p>}
                </div>
                <strong>{money(x.unit * x.quantity)}</strong>
              </div>
            ))}
            <div className="subtotal">
              <span>Subtotal</span>
              <strong>{money(data.total)}</strong>
            </div>
          </section>
        </div>
      ) : (
        <>
          <p>Your shopping bag is empty.</p>
          <Link href="/shop" className="arrow-link">
            Shop lighting <ArrowUpRight size={16} />
          </Link>
        </>
      )}
    </div>
  );
}
