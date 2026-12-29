import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
const globalDb = globalThis as typeof globalThis & { vesperDb?: PrismaClient };
export const db = process.env.DATABASE_URL
  ? (globalDb.vesperDb ??= new PrismaClient({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        connectionTimeoutMillis: 5000,
      }),
    }))
  : null;

const endpoint = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
export const catalogCacheScope = endpoint
  ? [
      endpoint.host,
      endpoint.pathname,
      endpoint.searchParams.get("schema") ?? "public",
    ].join("/")
  : "sample-catalog";
