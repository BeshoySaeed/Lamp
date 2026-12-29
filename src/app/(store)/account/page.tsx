import Link from "@/components/activity-link";
import { login, logout, register } from "@/app/actions";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/catalog";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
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
  searchParams: Promise<{ status?: string }>;
}) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  if (user && db) {
    const orders = await db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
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
        <section className="section">
          <h2>Orders</h2>
          {orders.length ? (
            orders.map((x) => (
              <p key={x.id}>
                {x.id.slice(0, 8)} · {money(x.total)} ·{" "}
                {x.status.toLowerCase().replaceAll("_", " ")}
              </p>
            ))
          ) : (
            <p>No orders yet.</p>
          )}
        </section>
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
            : "Check your email and password. Use at least 12 characters for a new account."}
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
