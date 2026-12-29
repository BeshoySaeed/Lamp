import { parts, type Configuration, type Product } from "./catalog";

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
  product: Pick<Product, "price" | "config" | "stock" | "customizable">,
  config: Configuration,
  catalog: LampPart[],
) {
  const selection = chosenParts(catalog, config);
  const defaults = chosenParts(catalog, product.config);
  const partIds = selection.flatMap((part) => (part ? [part.id] : []));
  const unchanged = partKinds.every(
    (kind) => product.config[kind] === config[kind],
  );
  const value = (options: (LampPart | undefined)[]) =>
    options.reduce((sum, part) => sum + (part?.extra ?? 0), 0);
  const price = product.price + value(selection) - value(defaults);
  const valid =
    price > 0 &&
    partIds.length === partKinds.length &&
    selection.every((part) => part?.active) &&
    (unchanged || product.customizable !== false);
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
