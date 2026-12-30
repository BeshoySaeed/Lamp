import { analyticsSearchTerm } from "./analytics-privacy";
import type { AnalyticsEvent } from "./analytics-events";
import { db } from "./db";

export function utcAnalyticsDay(now = new Date()) {
  return new Date(now.toISOString().slice(0, 10));
}

export async function recordCatalogActivity(activity: AnalyticsEvent) {
  if (!db) return;
  const counters: { event: string; source: string; dimension: string }[] = [
    {
      event: activity.event,
      source: "source" in activity ? activity.source : "",
      dimension: "slug" in activity ? activity.slug : "",
    },
  ];
  if (activity.event === "catalog_view" && activity.search) {
    counters.push({
      event: "catalog_search",
      source: activity.source,
      dimension: "",
    });
    if (activity.search.result === "empty")
      counters.push({
        event: "search_no_results",
        source: activity.search.reason,
        dimension: analyticsSearchTerm(activity.search.term ?? ""),
      });
  }
  const day = utcAnalyticsDay();
  const database = db;
  await database.$transaction(
    counters.map((counter) => {
      const key = { day, ...counter };
      return database.catalogMetric.upsert({
        where: { day_event_source_dimension: key },
        create: { ...key, count: 1 },
        update: { count: { increment: 1 } },
      });
    }),
  );
}
