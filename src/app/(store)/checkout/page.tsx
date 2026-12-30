import { randomUUID } from "node:crypto";
import Link from "@/components/activity-link";
import { ArrowUpRight } from "lucide-react";
import { checkout } from "@/app/actions";
import { cartSummary, checkoutQuote } from "@/lib/commerce";
import { money } from "@/lib/catalog";
import { Breadcrumbs, PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { PlaceOrderButton } from "@/components/place-order-button";
import { DeliveryCheckout } from "@/components/delivery-checkout";
import { egyptCheckoutMode } from "@/lib/egypt-delivery";
import { paymobConfig } from "@/lib/paymob";

const messages: Record<string, string> = {
  delivery:
    "This delivery area, rate or payment method changed. Check your selection and the updated total.",
  payment:
    "This payment method is temporarily unavailable. Try again or choose cash on delivery if available.",
  invalid:
    "Check your shipping details and try again. If you submitted several times, wait before retrying.",
  changed:
    "Your bag or its prices changed. Review the updated order summary before placing your order.",
  discount:
    "That discount code is invalid or expired. Enter another code or leave the field blank.",
  unavailable:
    "Your order could not be placed. Check your bag for unavailable items or try again.",
};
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
  const mode = egyptCheckoutMode();
  const delivery = mode === "sandbox" || mode === "live";
  const cardActive = delivery && !!paymobConfig(mode === "sandbox");
  const countries =
    delivery && db
      ? (
          await db.deliveryCountry.findMany({
            where: { active: true },
            orderBy: { name: "asc" },
            select: {
              code: true,
              name: true,
              defaultFee: true,
              cash: true,
              card: true,
              cities: {
                where: { active: true },
                orderBy: { city: "asc" },
                select: { id: true, city: true, region: true, fee: true },
              },
            },
          })
        )
          .map(({ card, ...country }) => ({
            ...country,
            card: card && cardActive,
          }))
          .filter(
            (country) =>
              (country.cash || country.card) &&
              (country.defaultFee != null || country.cities.length),
          )
      : [];
  const summary = data.items.map((item) => (
    <div
      className="bag-line"
      key={item.slug + Object.values(item.config).join("/")}
    >
      <div>
        <strong>
          {item.name} × {item.quantity}
        </strong>
        <p>{item.configuration}</p>
        {!item.available && <p>Currently unavailable</p>}
      </div>
      <strong>{money(item.unit * item.quantity)}</strong>
    </div>
  ));
  return (
    <div className="wrap page">
      <Breadcrumbs
        items={[{ label: "Bag", href: "/cart" }, { label: "Checkout" }]}
      />
      <PageIntro
        title="Checkout"
        description={
          mode === "live"
            ? "Choose delivery and a payment method."
            : mode === "closed"
              ? "Checkout is currently unavailable."
              : "Test checkout. No payment will be collected."
        }
      />
      {query.status && Object.hasOwn(messages, query.status) && (
        <p role="alert">{messages[query.status]}</p>
      )}
      {data.items.length && delivery ? (
        countries.length ? (
          <DeliveryCheckout
            countries={countries}
            token={randomUUID()}
            quote={checkoutQuote(data.items)}
            subtotal={data.total}
            summary={summary}
            userName={user?.name}
            userEmail={user?.email}
            unavailable={data.items.some((item) => !item.available)}
          />
        ) : (
          <p>
            Delivery is temporarily unavailable.{" "}
            <Link href="/contact">Contact Vesper</Link> for help.
          </p>
        )
      ) : data.items.length && mode === "closed" ? (
        <Link href="/cart" className="arrow-link">
          Return to bag
        </Link>
      ) : data.items.length ? (
        <div className="detail-grid">
          <form action={checkout} className="stack-form">
            <input type="hidden" name="token" value={randomUUID()} />
            <input
              type="hidden"
              name="quote"
              value={checkoutQuote(data.items)}
            />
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
            <PlaceOrderButton
              unavailable={data.items.some((x) => !x.available)}
            />
          </form>
          <section>
            <h2>Order summary</h2>
            {summary}
            <div className="subtotal">
              <span>Subtotal</span>
              <strong>{money(data.total)}</strong>
            </div>
            {!!db && (
              <p className="form-note">
                Any valid discount appears in the test order total on your
                receipt.
              </p>
            )}
            <Link href="/cart" className="arrow-link">
              Edit bag
            </Link>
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
