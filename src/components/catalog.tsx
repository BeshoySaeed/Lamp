import Link from "@/components/activity-link";
import { ProductGrid } from "./lighting";
import { PageIntro, Breadcrumbs, StructuredData } from "./site";
import { crumbData } from "@/lib/seo";
import { getCategories, products } from "@/lib/store";

export type Query = {
  q?: string;
  category?: string;
  sort?: string;
  page?: string;
  stock?: string;
};
export async function Catalog({
  title,
  description,
  path,
  query,
  category,
  collection,
}: {
  title: string;
  description: string;
  path: string;
  query: Query;
  category?: string;
  collection?: string;
}) {
  const [all, categories] = await Promise.all([products(), getCategories()]);
  const term = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const selected = category ?? query.category;
  const matches = all.filter(
    (p) =>
      (!selected || selected === p.category) &&
      (!collection || collection === p.collection) &&
      (!term ||
        [p.name, p.summary, p.material, p.category]
          .join(" ")
          .toLowerCase()
          .includes(term.toLowerCase())) &&
      (query.stock !== "1" || p.stock > 0),
  );
  matches.sort((a, b) =>
    query.sort === "price-asc"
      ? a.price - b.price
      : query.sort === "price-desc"
        ? b.price - a.price
        : a.name.localeCompare(b.name),
  );
  const pageSize = 9;
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.max(
    1,
    Math.min(pages, parseInt(query.page ?? "1", 10) || 1),
  );
  function pageURL(number: number) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query))
      if (typeof v === "string" && k !== "page") params.set(k, v);
    params.set("page", String(number));
    return path + "?" + params.toString();
  }
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: title, path }])} />
      <form className="filter-bar" action={path}>
        <label>
          Search
          <input
            type="search"
            name="q"
            defaultValue={term}
            placeholder="Find a lamp"
            maxLength={80}
          />
        </label>
        {!category && (
          <label>
            Category
            <select name="category" defaultValue={query.category ?? ""}>
              <option value="">All lighting</option>
              {categories.map((c) => (
                <option value={c.slug} key={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Sort by
          <select name="sort" defaultValue={query.sort ?? ""}>
            <option value="">Name</option>
            <option value="price-asc">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
          </select>
        </label>
        <label className="check-row">
          <input
            name="stock"
            type="checkbox"
            value="1"
            defaultChecked={query.stock === "1"}
          />{" "}
          In stock
        </label>
        <button className="button dark">Apply filters</button>
      </form>
      <p className="result-count">
        {matches.length} {matches.length === 1 ? "lamp" : "lamps"}
      </p>
      {matches.length ? (
        <ProductGrid
          products={matches.slice((page - 1) * pageSize, page * pageSize)}
        />
      ) : (
        <div className="empty">
          <p>No lamps match these filters.</p>
          <Link href={path} className="button outline">
            Clear filters
          </Link>
        </div>
      )}
      {pages > 1 && (
        <nav className="pagination" aria-label="Result pages">
          {Array.from({ length: pages }, (_, i) => (
            <Link
              key={i}
              href={pageURL(i + 1)}
              aria-current={i + 1 === page ? "page" : undefined}
            >
              {i + 1}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
