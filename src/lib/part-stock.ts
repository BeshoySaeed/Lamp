import { parts, type Configuration, type Product } from "./catalog";
import { compatibleConfiguration } from "./lamp-compatibility";

export const partKinds = ["shade", "stem", "finish"] as const;
export type PartKind = (typeof partKinds)[number];
export const partNames = {
  shade: "Shade",
  stem: "Structure",
  finish: "Finish",
};
export const previewProfiles = {
  shade: ["dome", "cone", "orbit", "disc"],
  stem: ["short", "tall", "arc"],
  finish: ["finish"],
} as const;
export type LampPart = {
  id: string;
  kind: PartKind;
  name: string;
  extra: number;
  stock: number;
  active: boolean;
  profile: string;
  color: string | null;
};
export const sampleParts: LampPart[] = partKinds.flatMap((kind) =>
  parts[kind].map((part) => ({
    ...part,
    kind,
    stock: 100,
    active: true,
    profile: kind === "finish" ? "finish" : part.id,
    color: "color" in part ? part.color : null,
  })),
);

export const chosenParts = (catalog: LampPart[], config: Configuration) =>
  partKinds.map((kind) =>
    catalog.find((part) => part.kind === kind && part.id === config[kind]),
  );

export function configurationQuote(
  product: Pick<
    Product,
    "price" | "config" | "stock" | "customizable" | "compatibility"
  >,
  config: Configuration,
  catalog: LampPart[],
) {
  const selection = chosenParts(catalog, config);
  const defaults = chosenParts(catalog, product.config);
  const partIds = selection.flatMap((part) => (part ? [part.id] : []));
  const value = (options: (LampPart | undefined)[]) =>
    options.reduce((sum, part) => sum + (part?.extra ?? 0), 0);
  const price = product.price + value(selection) - value(defaults);
  const valid =
    price > 0 &&
    partIds.length === partKinds.length &&
    selection.every((part) => part?.active) &&
    compatibleConfiguration(product, config);
  const stock = valid
    ? Math.min(product.stock, ...selection.map((part) => part?.stock ?? 0))
    : 0;
  return {
    stock,
    price: valid ? price : 0,
    partIds,
    valid,
    label: selection
      .map((part, index) => part?.name ?? config[partKinds[index]])
      .join(" / "),
  };
}

export function demand(items: { quantity: number; partIds: string[] }[]) {
  const quantities = new Map<string, number>();
  for (const item of items) {
    for (const id of item.partIds) {
      quantities.set(id, (quantities.get(id) ?? 0) + item.quantity);
    }
  }
  return [...quantities.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function compatiblePartCombinations(
  product: Pick<
    Product,
    "price" | "config" | "stock" | "customizable" | "compatibility"
  >,
  config: Configuration,
  catalog: LampPart[],
) {
  if (!product.compatibility?.excludedPairs.length || !product.stock) return [];
  const allow = product.compatibility.allowed;
  const options = new Map(
    partKinds.map((kind) => [
      kind,
      catalog
        .filter(
          (part) =>
            part.kind === kind &&
            part.active &&
            part.stock > 0 &&
            (!allow ||
              part.id === product.config[kind] ||
              allow[kind].includes(part.id)),
        )
        .map(({ id }) => id)
        .sort(
          (a, b) => Number(b === config[kind]) - Number(a === config[kind]),
        ),
    ]),
  );
  const results = new Map<
    string,
    { config: Configuration; label: string; price: number }
  >();
  for (const kind of partKinds) {
    const [first, second] = partKinds.filter((other) => other !== kind);
    for (const choice of options.get(kind) ?? []) {
      if (compatibleConfiguration(product, { ...config, [kind]: choice }))
        continue;
      let found = false;
      for (const a of options.get(first) ?? []) {
        for (const b of options.get(second) ?? []) {
          const next = { ...config, [kind]: choice, [first]: a, [second]: b };
          if (!compatibleConfiguration(product, next)) continue;
          const quote = configurationQuote(product, next, catalog);
          if (!quote.stock) continue;
          results.set(partKinds.map((partKind) => next[partKind]).join(":"), {
            config: next,
            label: quote.label,
            price: quote.price,
          });
          found = true;
          break;
        }
        if (found) break;
      }
    }
  }
  return [...results.values()];
}
