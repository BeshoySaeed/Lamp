import Link from "@/components/activity-link";
import { Fragment } from "react";
import { ProductGrid } from "./lighting";
import { PageIntro, Breadcrumbs, StructuredData } from "./site";
import { absolute, crumbData } from "@/lib/seo";
import {
  getCategories,
  products,
  specificationsForProducts,
} from "@/lib/store";
import { LampComparison } from "./lamp-comparison";
import { CatalogSearchField } from "./catalog-search-field";
import { CatalogActivity } from "./catalog-activity";
import { SuggestionLinks } from "./header-search";
import { searchStorefront } from "@/lib/storefront-search";
import { analyticsSearchTerm } from "@/lib/analytics-privacy";
import {
  catalogPage,
  catalogPageCount,
  catalogPagePath,
  catalogPageSize,
  hasCatalogFilters,
  type Query,
} from "@/lib/catalog-seo";
import {
  catalogSuggestions,
  searchRelevance,
  suggestionHref,
} from "@/lib/catalog-search";

const resultTypes = [
  ["", "All results"],
  ["lamps", "Lamps"],
  ["collections", "Collections"],
  ["guides", "Journal guides"],
] as const;
export async function Catalog({
  title,
  description,
  path,
  query,
  category,
  collection,
  children,
}: {
  title: string;
  description: string;
  path: string;
  query: Query;
  category?: string;
  collection?: string;
  children?: React.ReactNode;
}) {
  const term = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const shop = path === "/shop";
  const siteSearch = path === "/search";
  const showSearch = shop || siteSearch;
  const resultType = siteSearch
    ? (resultTypes.find(([value]) => value === query.type)?.[0] ?? "")
    : "";
  const showLamps = resultType === "" || resultType === "lamps";
  const [all, categories, related] = await Promise.all([
    products(),
    getCategories(),
    siteSearch && term ? searchStorefront(term, false) : [],
  ]);
  const filterForm = "catalog-filters";
  const specifications = await specificationsForProducts(
    showSearch || term ? all.map(({ slug }) => slug) : [],
  );
  const categoryNames = new Map(
    categories.map(({ slug, name }) => [slug, name]),
  );
  const index = all.map((lamp) => ({
    slug: lamp.slug,
    name: lamp.name,
    material:
      specifications
        .get(lamp.slug)
        ?.flatMap(({ rows }) => rows)
        .find(({ key }) => key === "materials")?.value ?? lamp.material,
    category: categoryNames.get(lamp.category) ?? lamp.category,
    categorySlug: lamp.category,
    summary: lamp.summary,
  }));
  const relevance = new Map(
    index.map((entry) => [entry.slug, searchRelevance(entry, term)]),
  );
  const selected = category ?? query.category;
  const matches = all.filter(
    (p) =>
      (!selected || selected === p.category) &&
      (!collection || collection === p.collection) &&
      (relevance.get(p.slug) ?? -1) >= 0 &&
      (query.stock !== "1" || p.stock > 0),
  );
  matches.sort((a, b) =>
    query.sort === "price-asc"
      ? a.price - b.price
      : query.sort === "price-desc"
        ? b.price - a.price
        : (relevance.get(b.slug) ?? 0) - (relevance.get(a.slug) ?? 0) ||
          a.name.localeCompare(b.name),
  );
  const filtered = siteSearch || hasCatalogFilters(query);
  const pages = catalogPageCount(matches.length);
  const page = catalogPage(query, pages, filtered);
  const canonicalPath = catalogPagePath(path, filtered ? 1 : page);
  const listed = matches.slice(
    (page - 1) * catalogPageSize,
    page * catalogPageSize,
  );
  const pageNumbers =
    pages <= 7
      ? Array.from({ length: pages }, (_, index) => index + 1)
      : [...new Set([1, page - 1, page, page + 1, pages])]
          .filter((number) => number >= 1 && number <= pages)
          .sort((a, b) => a - b);
  const visibleRelated = related.filter(({ kind }) =>
    resultType === "collections"
      ? kind === "Collection"
      : resultType === "guides"
        ? kind === "Journal guide"
        : resultType === "",
  );
  const total = (showLamps ? matches.length : 0) + visibleRelated.length;
  const broaderMatch =
    siteSearch && Boolean(term) && Boolean(related.length || matches.length);
  const emptySuggestions =
    total || broaderMatch || (siteSearch && !term)
      ? []
      : catalogSuggestions(index, term);
  const canBroaden =
    Boolean(term) && [...relevance.values()].some((score) => score >= 0);
  const recoveryPath = category || collection ? "/shop" : path;
  const allResultsURL = term
    ? path + "?" + new URLSearchParams({ q: term })
    : path;
  const availableCategories = categories.filter((item) =>
    all.some((lamp) => lamp.category === item.slug),
  );
  function categoryURL(slug?: string) {
    const params = new URLSearchParams();
    if (term) params.set("q", term);
    if (query.stock === "1") params.set("stock", "1");
    if (query.sort) params.set("sort", query.sort);
    if (slug) params.set("category", slug);
    return params.size ? path + "?" + params : path;
  }
  function pageURL(number: number) {
    return catalogPagePath(path, number, query);
  }
  function typeURL(type: string) {
    const params = new URLSearchParams();
    if (term) params.set("q", term);
    if (query.category && typeof query.category === "string")
      params.set("category", query.category);
    if (query.stock === "1") params.set("stock", "1");
    if (query.sort && typeof query.sort === "string")
      params.set("sort", query.sort);
    if (type) params.set("type", type);
    return params.size ? path + "?" + params : path;
  }
  const filters = (
    <form className="filter-bar" action={path} id={filterForm}>
      {resultType && <input type="hidden" name="type" value={resultType} />}
      {!showSearch && (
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
      )}
      {!category && (
        <label>
          Category
          <select name="category" defaultValue={query.category ?? ""}>
            <option value="">All lighting</option>
            {availableCategories.map((c) => (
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
          <option value="">{term ? "Best match" : "Name"}</option>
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
  );
  return (
    <div className={"wrap page" + (shop ? " shop-page" : "")}>
      <CatalogActivity
        viewKey={JSON.stringify([
          path,
          term,
          selected,
          query.stock,
          query.sort,
          page,
          resultType,
        ])}
        activity={{
          event: "catalog_view",
          source: shop
            ? "shop"
            : path === "/search"
              ? "search"
              : category
                ? "category"
                : "collection",
          search: term
            ? total
              ? { result: "found" }
              : {
                  result: "empty",
                  reason: canBroaden || broaderMatch ? "filters" : "no_match",
                  term: analyticsSearchTerm(term),
                }
            : undefined,
        }}
      />
      <Breadcrumbs
        items={
          collection
            ? [{ label: "Collections", href: "/collections" }, { label: title }]
            : [{ label: title }]
        }
      />
      <PageIntro title={title} description={description} />
      <StructuredData
        data={crumbData(
          collection
            ? [
                { name: "Collections", path: "/collections" },
                { name: title, path: canonicalPath },
              ]
            : [{ name: title, path: canonicalPath }],
        )}
      />
      {!filtered && listed.length > 0 && (
        <StructuredData
          data={{
            "@context": "https://schema.org",
            "@type": "ItemList",
            "@id": absolute(canonicalPath + "#lamps"),
            name: title,
            itemListElement: listed.map((lamp, index) => ({
              "@type": "ListItem",
              position: (page - 1) * catalogPageSize + index + 1,
              name: lamp.name,
              url: absolute("/shop/" + lamp.slug),
            })),
          }}
        />
      )}
      {shop && (
        <nav className="shop-categories" aria-label="Shop by lamp type">
          <Link
            href={categoryURL()}
            aria-current={!selected ? "page" : undefined}
          >
            All lamps
          </Link>
          {availableCategories.map((item) => (
            <Link
              key={item.slug}
              href={categoryURL(item.slug)}
              aria-current={selected === item.slug ? "page" : undefined}
            >
              {item.name}
            </Link>
          ))}
        </nav>
      )}
      {showSearch && (
        <CatalogSearchField
          key={term}
          entries={index.map(({ slug, name, material, category }) => ({
            slug,
            name,
            material,
            category,
          }))}
          initialQuery={term}
          formId={filterForm}
          path={path}
        />
      )}
      {siteSearch && (
        <nav
          className="shop-categories search-result-types"
          aria-label="Search result type"
        >
          {resultTypes.map(([type, label]) => (
            <Link
              key={type}
              href={typeURL(type)}
              aria-current={type === resultType ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      {siteSearch && (
        <p className="result-count">
          {total} {total === 1 ? "result" : "results"}
          {term && <> for “{term}”</>}
        </p>
      )}
      {!showLamps && (
        <form action={path} id={filterForm}>
          <input type="hidden" name="type" value={resultType} />
        </form>
      )}
      {!!visibleRelated.length && (
        <section className="search-related">
          <h2>
            {resultType === "collections"
              ? "Collections"
              : resultType === "guides"
                ? "Journal guides"
                : "Collections and Journal"}
          </h2>
          <SuggestionLinks results={visibleRelated} />
        </section>
      )}
      {shop ? (
        <details
          className="shop-filters"
          open={Boolean(query.sort || query.stock)}
        >
          <summary>
            <span>Filter and sort</span>
            <span>
              {matches.length} {matches.length === 1 ? "lamp" : "lamps"}
            </span>
          </summary>
          {filters}
          {Boolean(term || selected || query.sort || query.stock) && (
            <Link href={path} className="arrow-link">
              Clear filters
            </Link>
          )}
        </details>
      ) : (
        showLamps && (
          <>
            {filters}
            {!siteSearch && (
              <p className="result-count">
                {matches.length} {matches.length === 1 ? "lamp" : "lamps"}
              </p>
            )}
          </>
        )
      )}
      {shop && <LampComparison lamps={all} specifications={specifications} />}
      {showLamps && matches.length > 0 && (
        <ProductGrid products={listed} heading="h2" />
      )}
      {total === 0 && (
        <div className="empty">
          <p>
            {siteSearch
              ? term
                ? "No " +
                  (resultType === "guides"
                    ? "Journal guides"
                    : resultType || "results") +
                  " match “" +
                  term +
                  "”."
                : "Enter a name, material or room to get started."
              : term
                ? "No lamps match “" + term + "”."
                : "No lamps match these filters."}
          </p>
          {siteSearch && (broaderMatch || canBroaden) ? (
            <Link href={allResultsURL} className="arrow-link">
              {resultType ? (
                <>Search all types for “{term}”</>
              ) : (
                "Clear lamp filters"
              )}
            </Link>
          ) : (
            !siteSearch &&
            canBroaden && (
              <Link
                href={recoveryPath + "?" + new URLSearchParams({ q: term })}
                className="arrow-link"
              >
                Search all lamps for “{term}”
              </Link>
            )
          )}
          {emptySuggestions.length > 0 && (
            <nav
              className="empty-search-suggestions"
              aria-label="Suggested searches"
            >
              <p>Try another search</p>
              <ul>
                {emptySuggestions.map((suggestion) => (
                  <li
                    key={
                      suggestion.kind +
                      ":" +
                      (suggestion.slug ?? suggestion.label)
                    }
                  >
                    <Link
                      className="choice"
                      href={suggestionHref(recoveryPath, suggestion)}
                    >
                      {suggestion.label}
                      <small>{suggestion.kind}</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {siteSearch ? (
            <nav className="header-search-browse" aria-label="Browse instead">
              <Link href="/shop">Browse lamps</Link>
              <Link href="/collections">Browse collections</Link>
              <Link href="/journal">Browse the Journal</Link>
            </nav>
          ) : (
            <Link href={recoveryPath} className="button outline">
              Browse all lamps
            </Link>
          )}
        </div>
      )}
      {showLamps && pages > 1 && (
        <nav className="pagination" aria-label="Result pages">
          {pageNumbers.map((number, index) => (
            <Fragment key={number}>
              {index > 0 && number > pageNumbers[index - 1] + 1 && (
                <span aria-hidden="true">…</span>
              )}
              <Link
                href={pageURL(number)}
                aria-current={number === page ? "page" : undefined}
              >
                {number}
              </Link>
            </Fragment>
          ))}
        </nav>
      )}
      {children}
    </div>
  );
}
