import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
import type { Prisma } from "../generated/prisma/client";
import { lockCartReferences } from "./catalog-locks";
import { localStore } from "./local";
import { sampleProducts, type Product } from "./catalog";
import {
  cartSchema,
  configSchema,
  readCompatibility,
  type CartLine,
} from "./schema";
import {
  configurationQuote,
  demand,
  sampleParts,
  type LampPart,
} from "./part-stock";
import { readParts } from "./parts-store";

const keyOf = (line: CartLine) =>
  [line.slug, line.config.shade, line.config.stem, line.config.finish].join(
    "/",
  );
export const cartCookie = "vesper_cart";
export class CartPriceChangedError extends Error {}
type SellableLamp = Pick<
  Product,
  | "slug"
  | "name"
  | "price"
  | "stock"
  | "config"
  | "customizable"
  | "compatibility"
> & { image?: string };

export async function readCart() {
  const id = (await cookies()).get(cartCookie)?.value;
  if (!id || !/^[\da-z-]{20,60}$/.test(id))
    return { id: null, lines: [] as CartLine[] };
  const items = db
    ? (await db.cart.findUnique({ where: { id } }))?.items
    : JSON.parse(
        String(
          localStore()
            .prepare("SELECT value FROM records WHERE key=?")
            .get("cart:" + id)?.value ?? "[]",
        ),
      );
  return { id, lines: cartSchema.safeParse(items).data ?? [] };
}

function merge(
  lines: CartLine[],
  line: CartLine,
  operation: "add" | "set" | "remove",
) {
  const key = keyOf(line);
  const current = lines.find((item) => keyOf(item) === key);
  const quantity =
    operation === "add"
      ? (current?.quantity ?? 0) + line.quantity
      : line.quantity;
  const rest = lines.filter((item) => keyOf(item) !== key);
  return cartSchema.parse(
    operation === "remove" ? rest : [...rest, { ...line, quantity }],
  );
}

export async function updateCart(
  line: CartLine,
  operation: "add" | "set" | "remove",
  expectedUnit?: number,
) {
  const jar = await cookies();
  const state = await readCart();
  const id = state.id ?? randomUUID();
  if (db) {
    await db.$transaction(async (tx) => {
      await tx.cart.upsert({
        where: { id },
        create: { id, items: [] },
        update: { updatedAt: new Date() },
      });
      await tx.$queryRaw`SELECT id FROM "Cart" WHERE id = ${id} FOR UPDATE`;
      const cart = await tx.cart.findUniqueOrThrow({ where: { id } });
      const items = merge(cartSchema.parse(cart.items), line, operation);
      if (operation !== "remove") {
        await lockCartReferences(tx, [line], "cart");
        const { products, parts } = await cartCatalog(items, tx);
        ensureAvailable(items, line, products, parts, expectedUnit);
      }
      await tx.cart.update({ where: { id }, data: { items } });
    });
  } else {
    const local = localStore();
    const current = cartSchema.parse(
      JSON.parse(
        String(
          local
            .prepare("SELECT value FROM records WHERE key=?")
            .get("cart:" + id)?.value ?? "[]",
        ),
      ),
    );
    const items = merge(current, line, operation);
    if (operation !== "remove")
      ensureAvailable(items, line, sampleProducts, sampleParts, expectedUnit);
    local
      .prepare(
        "INSERT INTO records VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      )
      .run("cart:" + id, JSON.stringify(items));
  }
  jar.set(cartCookie, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https:") ?? false,
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

function ensureAvailable(
  items: CartLine[],
  changed: CartLine,
  products: SellableLamp[],
  parts: LampPart[],
  expectedUnit?: number,
) {
  const item = priceLines(items, products, parts).find(
    (line) => keyOf(line) === keyOf(changed),
  );
  if (item && item.partIds.length === 0) {
    throw Error("This configuration is unavailable for the selected lamp.");
  }
  if (!item?.available) {
    throw Error("This configuration or quantity is unavailable.");
  }
  if (expectedUnit !== undefined && expectedUnit !== item.unit) {
    throw new CartPriceChangedError(
      "The price changed. Refresh this build to see the current price before adding it.",
    );
  }
}
export async function liveProducts(
  connection: Pick<Prisma.TransactionClient, "product"> | null = db,
  slugs?: string[],
): Promise<SellableLamp[]> {
  if (!connection) return sampleProducts;
  if (slugs?.length === 0) return [];
  const rows = await connection.product.findMany({
    where: { active: true, slug: slugs ? { in: slugs } : undefined },
    select: {
      slug: true,
      name: true,
      price: true,
      customizable: true,
      compatibility: true,
      config: true,
      inventory: { select: { quantity: true } },
      images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
    },
  });
  return rows.flatMap((row) => {
    const config = configSchema.safeParse(row.config).data;
    return config
      ? [
          {
            ...row,
            image: row.images[0]?.url,
            stock: row.inventory?.quantity ?? 0,
            config,
            compatibility: readCompatibility(row.compatibility),
          },
        ]
      : [];
  });
}

export async function cartCatalog(
  lines: CartLine[],
  connection: Pick<
    Prisma.TransactionClient,
    "product" | "lampPart"
  > | null = db,
) {
  const products = await liveProducts(connection, [
    ...new Set(lines.map(({ slug }) => slug)),
  ]);
  const ids = [
    ...new Set(
      [...lines, ...products].flatMap(({ config }) => Object.values(config)),
    ),
  ];
  return { products, parts: await readParts(connection, ids) };
}

export function priceLines(
  lines: CartLine[],
  products: SellableLamp[],
  parts: LampPart[],
) {
  const bySlug = new Map(products.map((item) => [item.slug, item]));
  const items = lines.map((line) => {
    const product = bySlug.get(line.slug);
    const quote = product && configurationQuote(product, line.config, parts);
    return {
      ...line,
      name: product?.name ?? line.slug,
      image: product?.image,
      unit: quote?.price ?? 0,
      configuration: quote?.label ?? Object.values(line.config).join(" / "),
      partIds: quote?.valid ? quote.partIds : [],
      available: !!quote?.valid && quote.stock >= line.quantity,
    };
  });
  const busyParts = new Set(
    demand(items)
      .filter(
        ([id, quantity]) =>
          quantity > (parts.find((part) => part.id === id)?.stock ?? 0),
      )
      .map(([id]) => id),
  );
  const lampCounts = new Map<string, number>();
  for (const line of items.filter(({ partIds }) => partIds.length > 0))
    lampCounts.set(line.slug, (lampCounts.get(line.slug) ?? 0) + line.quantity);
  return items.map((line) => ({
    ...line,
    available:
      line.available &&
      (lampCounts.get(line.slug) ?? 0) <= (bySlug.get(line.slug)?.stock ?? 0) &&
      !line.partIds.some((id) => busyParts.has(id)),
  }));
}

export async function cartSummary() {
  const { lines } = await readCart();
  if (!lines.length) return { items: [], total: 0 };
  const { products, parts } = await cartCatalog(lines);
  const items = priceLines(lines, products, parts);
  return {
    items,
    total: items.reduce((sum, line) => sum + line.unit * line.quantity, 0),
  };
}

export function checkoutQuote(items: ReturnType<typeof priceLines>) {
  return JSON.stringify(
    items.map((item) => [keyOf(item), item.quantity, item.unit]).sort(),
  );
}
