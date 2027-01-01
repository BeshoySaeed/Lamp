import Link from "@/components/activity-link";
import { AdminTitle, Panel, adminMeta } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/admin";
import { utcAnalyticsDay } from "@/lib/catalog-analytics";
import { money, storeCurrency } from "@/lib/catalog";

export const metadata = adminMeta("Analytics");

const counts = new Intl.NumberFormat("en");
const browseSources = [
  ["shop", "Shop"],
  ["search", "Search lighting"],
  ["category", "Category pages"],
  ["collection", "Collection pages"],
] as const;
const bagSources = [
  ["lamp_card", "Lamp cards and quick view"],
  ["product", "Product pages"],
  ["studio", "Lamp Studio"],
  ["room_preview", "Room Preview"],
] as const;

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const [db, query] = await Promise.all([requireAdmin(), searchParams]);
  const days = query.days === "7" ? 7 : 30;
  const start = utcAnalyticsDay();
  start.setUTCDate(start.getUTCDate() - days + 1);
  const period = { day: { gte: start } };
  const liveOrders = { isTest: false, currency: storeCurrency };
  const [activity, lamps, emptySearches, started, paid, refunds] =
    await Promise.all([
      db.catalogMetric.groupBy({
        by: ["event", "source"],
        where: period,
        _sum: { count: true },
      }),
      db.catalogMetric.groupBy({
        by: ["event", "dimension"],
        where: {
          ...period,
          event: { in: ["product_view", "quick_view", "added_to_bag"] },
        },
        _sum: { count: true },
      }),
      db.catalogMetric.groupBy({
        by: ["dimension", "source"],
        where: { ...period, event: "search_no_results" },
        _sum: { count: true },
        orderBy: [
          { _sum: { count: "desc" } },
          { dimension: "asc" },
          { source: "asc" },
        ],
        take: 12,
      }),
      db.order.count({ where: { ...liveOrders, createdAt: { gte: start } } }),
      db.order.aggregate({
        where: { ...liveOrders, paidAt: { gte: start } },
        _count: { _all: true },
        _sum: { total: true },
      }),
      db.order.aggregate({
        where: { ...liveOrders, refundedAt: { gte: start } },
        _count: { _all: true },
        _sum: { total: true },
      }),
    ]);
  const lampActivity = new Map<
    string,
    { views: number; quickViews: number; adds: number }
  >();
  for (const row of lamps) {
    const data = lampActivity.get(row.dimension) ?? {
      views: 0,
      quickViews: 0,
      adds: 0,
    };
    const key =
      row.event === "product_view"
        ? "views"
        : row.event === "quick_view"
          ? "quickViews"
          : "adds";
    data[key] += row._sum.count ?? 0;
    lampActivity.set(row.dimension, data);
  }
  const topLamps = [...lampActivity]
    .sort(
      (a, b) =>
        b[1].views - a[1].views ||
        b[1].adds - a[1].adds ||
        a[0].localeCompare(b[0]),
    )
    .slice(0, 10);
  const names = await db.product.findMany({
    where: { slug: { in: topLamps.map(([slug]) => slug) } },
    select: { slug: true, name: true },
  });
  const lampNames = new Map(names.map(({ slug, name }) => [slug, name]));
  const total = (event: string, source?: string) =>
    activity.reduce(
      (sum, row) =>
        sum +
        (row.event === event && (source === undefined || row.source === source)
          ? (row._sum.count ?? 0)
          : 0),
      0,
    );
  const metrics = [
    ["Catalog views", total("catalog_view")],
    ["Product page views", total("product_view")],
    ["Search result views", total("catalog_search")],
    ["Adds to bag", total("added_to_bag")],
  ] as const;
  const searches = total("catalog_search");
  const misses = total("search_no_results");
  return (
    <>
      <AdminTitle
        title="Catalog analytics"
        description={
          "Activity during the last " +
          days +
          " UTC days, including today. Counts represent actions."
        }
        action={
          <nav className="ops-tabs" aria-label="Analytics date range">
            <Link
              href="/admin/analytics?days=7"
              aria-current={days === 7 ? "page" : undefined}
            >
              Last 7 days
            </Link>
            <Link
              href="/admin/analytics"
              aria-current={days === 30 ? "page" : undefined}
            >
              Last 30 days
            </Link>
          </nav>
        }
      />
      {process.env.CATALOG_ANALYTICS === "off" && (
        <p className="ops-empty">New analytics recording is disabled.</p>
      )}
      <div className="ops-metrics">
        {metrics.map(([label, value]) => (
          <div key={label} className="ops-metric">
            <strong>{counts.format(value)}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="ops-overview">
        <Panel
          title="Orders and payments"
          caption="Live EGP orders only. Payments and refunds are counted on the dates they were recorded."
        >
          <MetricList
            rows={[
              ["Orders started", started],
              ["Payments received", paid._count._all],
              ["Full refunds", refunds._count._all],
            ]}
          />
          <p>
            Net collected{" "}
            {money((paid._sum.total ?? 0) - (refunds._sum.total ?? 0))}
          </p>
        </Panel>
        <Panel title="Lamp activity">
          {topLamps.length ? (
            <div
              className="ops-table-wrap"
              role="region"
              tabIndex={0}
              aria-label="Activity by lamp"
            >
              <table className="ops-table">
                <thead>
                  <tr>
                    <th scope="col">Lamp</th>
                    <th scope="col">Page views</th>
                    <th scope="col">Quick views</th>
                    <th scope="col">Adds</th>
                  </tr>
                </thead>
                <tbody>
                  {topLamps.map(([slug, row]) => (
                    <tr key={slug}>
                      <th scope="row">{lampNames.get(slug) ?? slug}</th>
                      <td>{counts.format(row.views)}</td>
                      <td>{counts.format(row.quickViews)}</td>
                      <td>{counts.format(row.adds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="ops-empty">No lamp activity in this date range.</p>
          )}
        </Panel>
        <Panel
          title="Searches with no results"
          caption={
            searches
              ? counts.format(misses) +
                " of " +
                counts.format(searches) +
                " searches had no results (" +
                new Intl.NumberFormat("en", {
                  style: "percent",
                  maximumFractionDigits: 1,
                }).format(misses / searches) +
                ")."
              : "No searches recorded in this date range."
          }
        >
          {emptySearches.length ? (
            <div
              className="ops-table-wrap"
              role="region"
              tabIndex={0}
              aria-label="Searches with no results"
            >
              <table className="ops-table">
                <thead>
                  <tr>
                    <th scope="col">Search term</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {emptySearches.map((row) => (
                    <tr key={JSON.stringify([row.dimension, row.source])}>
                      <th scope="row">
                        {row.dimension || "Search term withheld"}
                      </th>
                      <td>
                        {row.source === "filters"
                          ? "Outside current filters"
                          : "No matching lamp"}
                      </td>
                      <td>{counts.format(row._sum.count ?? 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="ops-empty">
              No searches with zero results in this date range.
            </p>
          )}
        </Panel>
        <Panel title="Catalog browsing">
          <MetricList
            rows={browseSources.map(([source, label]) => [
              label,
              total("catalog_view", source),
            ])}
          />
        </Panel>
        <Panel title="Add to bag by source">
          <MetricList
            rows={bagSources.map(([source, label]) => [
              label,
              total("added_to_bag", source),
            ])}
          />
        </Panel>
        <Panel title="Lamp Studio">
          <MetricList
            rows={[
              ["Studio opens", total("tool_view", "studio")],
              ["Build changes", total("build_changed", "studio")],
            ]}
          />
        </Panel>
        <Panel title="Room Preview">
          <MetricList
            rows={[
              ["Room Preview opens", total("tool_view", "room_preview")],
              ["Photos previewed", total("room_photo_ready")],
              ["Previews adjusted", total("room_adjusted")],
              ["Suggestion requests", total("room_suggestions")],
              [
                "Suggested lamps selected",
                total("room_recommendation_selected"),
              ],
              ["Build changes", total("build_changed", "room_preview")],
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

function MetricList({
  rows,
}: {
  rows: readonly (readonly [string, number])[];
}) {
  return (
    <dl className="ops-analytics-counts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{counts.format(value)}</dd>
        </div>
      ))}
    </dl>
  );
}
