import Link from "@/components/activity-link";
export default function NotFound() {
  return (
    <section className="wrap page empty">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>The page may have moved. Explore the collection or return home.</p>
      <div className="actions">
        <Link className="button dark" href="/shop">
          Shop lighting
        </Link>
        <Link className="button outline" href="/">
          Home
        </Link>
      </div>
    </section>
  );
}
