import Link from "@/components/activity-link";
import { login, logout, register } from "@/app/actions";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/catalog";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { orderItemsSchema } from "@/lib/schema";
import { emailDeliveryConfig } from "@/lib/transactional-email";
import { requestEmailVerification } from "@/app/account-security-actions";
export const dynamic = "force-dynamic";
export const metadata = seo(
  "Account",
  "Sign in to view your Vesper orders and wishlist.",
  "/account",
  undefined,
  true,
);
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  if (user && db) {
    const pageSize = 20;
    const page = Math.max(
      1,
      Math.min(10000, Number.parseInt(query.page ?? "1", 10) || 1),
    );
    const orders = await db.order.findMany({
      where: { userId: user.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
      select: {
        id: true,
        items: true,
        total: true,
        status: true,
        isTest: true,
        currency: true,
        trackingReference: true,
        paymentMethod: true,
        paidAt: true,
      },
    });
    const orderHistory = orders
      .slice(0, pageSize)
      .map(({ items, ...order }) => ({
        ...order,
        items: orderItemsSchema.safeParse(items).data ?? [],
      }));
    const shippedSlugs = [
      ...new Set(
        orderHistory
          .filter(
            ({ status }) => status === "SHIPPED" || status === "DELIVERED",
          )
          .flatMap(({ items }) => items.map(({ slug }) => slug)),
      ),
    ];
    const activeLamps = new Set(
      shippedSlugs.length
        ? (
            await db.product.findMany({
              where: { active: true, slug: { in: shippedSlugs } },
              select: { slug: true },
            })
          ).map(({ slug }) => slug)
        : [],
    );
    return (
      <div className="wrap page">
        <PageIntro title={"Welcome, " + user.name} description={user.email} />
        <div className="actions">
          <Link className="button outline" href="/wishlist">
            Wishlist
          </Link>
          {user.role === "ADMIN" && (
            <Link className="button outline" href="/admin">
              Admin dashboard
            </Link>
          )}
          <form action={logout}>
            <button className="button dark">Sign out</button>
          </form>
        </div>
        {emailDeliveryConfig() && (
          <section className="section">
            <h2>Account security</h2>
            {user.emailVerifiedAt ? (
              <p>Email verified</p>
            ) : (
              <form action={requestEmailVerification}>
                <button className="button outline">
                  Send email verification link
                </button>
              </form>
            )}
          </section>
        )}
        <section className="section">
          <h2>Orders</h2>
          {orderHistory.length ? (
            orderHistory.map((x) => (
              <article className="review" key={x.id}>
                <p>
                  {x.isTest ? "Test order" : "Order"}{" "}
                  {x.id.slice(0, 8).toUpperCase()} ·{" "}
                  {money(x.total, x.currency)} ·{" "}
                  {x.status.toLowerCase().replaceAll("_", " ")}
                </p>
                <Link href={"/account/orders/" + x.id} className="arrow-link">
                  View order {x.id.slice(0, 8).toUpperCase()}
                </Link>
                {x.trackingReference && (
                  <p>Tracking reference {x.trackingReference}</p>
                )}
                {x.paymentMethod === "CASH_ON_DELIVERY" &&
                  !x.paidAt &&
                  x.status !== "CANCELLED" && <p>Cash due at delivery</p>}
                <ul>
                  {x.items.map((item, index) => (
                    <li key={index}>
                      {item.name} × {item.quantity}
                      {(x.status === "SHIPPED" || x.status === "DELIVERED") &&
                        activeLamps.has(item.slug) && (
                          <>
                            {" "}
                            ·{" "}
                            <Link href={"/shop/" + item.slug + "#reviews"}>
                              Review {item.name}
                            </Link>
                          </>
                        )}
                    </li>
                  ))}
                </ul>
              </article>
            ))
          ) : (
            <p>No orders yet.</p>
          )}
        </section>
        {(page > 1 || orders.length > pageSize) && (
          <nav className="actions" aria-label="Order history pages">
            {page > 1 && (
              <Link
                href={page === 2 ? "/account" : "/account?page=" + (page - 1)}
              >
                Previous orders
              </Link>
            )}
            <span>Page {page}</span>
            {orders.length > pageSize && (
              <Link href={"/account?page=" + (page + 1)}>More orders</Link>
            )}
          </nav>
        )}
      </div>
    );
  }
  const enabled = !!db && !!process.env.AUTH_SECRET;
  return (
    <div className="wrap page">
      <PageIntro
        title="Your account"
        description={
          enabled
            ? "Sign in or create an account to save lamps and see your orders."
            : "Account sign-in is available when the store database and authentication are configured."
        }
      />
      {query.status && (
        <p role="alert">
          {query.status === "setup"
            ? "The account service is not configured."
            : "Check your email, password, and authenticator code if required. Use at least 12 characters for a new account."}
        </p>
      )}
      <div className="detail-grid">
        <form action={login} className="stack-form">
          <h2>Sign in</h2>
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete="current-password"
              required
            />
          </label>
          <button className="button dark" disabled={!enabled}>
            Sign in
          </button>
          <details>
            <summary>Administrator sign-in</summary>
            <label>
              Authenticator code{" "}
              <input
                name="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
              />
            </label>
          </details>
          {emailDeliveryConfig() && (
            <Link href="/account/security">Forgot your password?</Link>
          )}
        </form>
        <form action={register} className="stack-form">
          <h2>Create account</h2>
          <label>
            Name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={90}
            />
          </label>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
            />
          </label>
          <button className="button outline" disabled={!enabled}>
            Create account
          </button>
        </form>
      </div>
    </div>
  );
}
