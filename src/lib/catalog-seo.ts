import { notFound } from "next/navigation";
import { seo } from "./seo";

export type Query = {
  q?: string;
  category?: string;
  sort?: string;
  page?: string;
  stock?: string;
  type?: string;
};

export const catalogPageSize = 9;
const filterKeys = ["q", "category", "sort", "stock", "type"] as const;

export function hasCatalogFilters(query: Query) {
  return filterKeys.some((key) => {
    const value = query[key];
    if (Array.isArray(value)) return true;
    return typeof value === "string" && Boolean(value.trim());
  });
}

export function catalogPageCount(total: number) {
  return Math.max(1, Math.ceil(total / catalogPageSize));
}

export function catalogPagePath(path: string, page: number, query?: Query) {
  const params = new URLSearchParams();
  for (const key of filterKeys) {
    const value = query?.[key];
    if (typeof value === "string" && value.trim()) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  return params.size ? path + "?" + params : path;
}

export function catalogPage(query: Query, pages: number, filtered: boolean) {
  if (query.page === undefined || query.page === "") return 1;
  if (filtered)
    return Math.max(1, Math.min(pages, Number.parseInt(query.page, 10) || 1));
  if (typeof query.page !== "string" || !/^\d+$/.test(query.page)) notFound();
  const page = Number(query.page);
  if (!Number.isSafeInteger(page) || page < 1 || page > pages) notFound();
  return page;
}

export function catalogMetadata(
  title: string,
  description: string,
  path: string,
  query: Query,
  total: number,
  image?: string,
) {
  const filtered = hasCatalogFilters(query);
  const page = catalogPage(query, catalogPageCount(total), filtered);
  const metadata = seo(
    !filtered && page > 1 ? title + " – Page " + page : title,
    description,
    catalogPagePath(path, filtered ? 1 : page),
    image,
    filtered || total === 0,
  );
  if (filtered || total === 0) metadata.robots = { index: false, follow: true };
  return metadata;
}
