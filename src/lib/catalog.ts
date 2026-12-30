import type { Merchandising } from "./merchandising";
import type { LampCompatibility } from "./lamp-compatibility";

export const categories = [
  {
    slug: "table",
    name: "Table lamps",
    description: "A softer light, close at hand.",
  },
  {
    slug: "floor",
    name: "Floor lamps",
    description: "Ground a corner with sculptural light.",
  },
  {
    slug: "pendant",
    name: "Pendant lights",
    description: "Warm pools of light from above.",
  },
  {
    slug: "wall",
    name: "Wall lights",
    description: "A quieter accent for passage and rest.",
  },
  {
    slug: "chandelier",
    name: "Chandeliers",
    description: "Light arranged as a centerpiece.",
  },
  {
    slug: "architectural",
    name: "Architectural lighting",
    description: "Shape a room with directed light.",
  },
] as const;

export const parts = {
  shade: [
    { id: "dome", name: "Linen dome", extra: 0 },
    { id: "cone", name: "Tapered shade", extra: 2000 },
    { id: "orbit", name: "Opal globe", extra: 4500 },
    { id: "disc", name: "Layered disc", extra: 3000 },
  ],
  stem: [
    { id: "short", name: "Low column", extra: 0 },
    { id: "tall", name: "Tall column", extra: 2500 },
    { id: "arc", name: "Curved stem", extra: 4000 },
  ],
  finish: [
    { id: "umber", name: "Burnt umber", color: "#755142", extra: 0 },
    { id: "ivory", name: "Soft ivory", color: "#ded0b9", extra: 0 },
    { id: "bronze", name: "Aged bronze", color: "#a78656", extra: 2500 },
    { id: "charcoal", name: "Charcoal", color: "#33302c", extra: 0 },
  ],
} as const;

export type Configuration = Record<keyof typeof parts, string>;
export type Product = {
  slug: string;
  name: string;
  category: string;
  categoryLabel?: string;
  collection: string;
  price: number;
  stock: number;
  image: string;
  imageAlt?: string;
  hasPhoto?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  previewEnabled?: boolean;
  summary: string;
  material: string;
  dimensions: string;
  config: Configuration;
  customizable?: boolean;
  compatibility?: LampCompatibility;
  baseStock?: number;
  merchandising?: Merchandising;
  glow: {
    x: number;
    y: number;
    spread: number;
    intensity: number;
    color: string;
    duration: number;
  };
};
const glow = (y: number, spread: number, x = 50) => ({
  x,
  y,
  spread,
  intensity: 0.72,
  color: "#ffc878",
  duration: 420,
});
export const defaultLampGlow = glow(35, 48);
export const sampleProducts: Product[] = [
  {
    slug: "forma",
    name: "Forma",
    category: "table",
    collection: "study-in-light",
    price: 28000,
    stock: 22,
    image: "/images/forma.webp",
    summary:
      "A linen dome balanced on a fluted ceramic base. Forma brings a low, warm glow to a reading chair, console or bedside.",
    material: "Linen, fluted ceramic, aged bronze",
    dimensions: "32 × 32 × 40 cm",
    config: { shade: "dome", stem: "short", finish: "umber" },
    glow: glow(38, 55),
  },
  {
    slug: "still",
    name: "Still",
    category: "floor",
    collection: "study-in-light",
    price: 46000,
    stock: 12,
    image: "/images/still.webp",
    summary:
      "An arched silhouette with a tapered shade that draws an intimate pool of light into a room.",
    material: "Brushed bronze, woven linen",
    dimensions: "42 × 52 × 148 cm",
    config: { shade: "cone", stem: "arc", finish: "bronze" },
    glow: glow(24, 56, 68),
  },
  {
    slug: "halo",
    name: "Halo",
    category: "pendant",
    collection: "study-in-light",
    price: 34000,
    stock: 16,
    image: "/images/halo.webp",
    summary:
      "Layers of ivory diffuse light across a table, with a soft edge that changes as you move around it.",
    material: "Powder-coated aluminum, opal diffuser",
    dimensions: "45 × 45 × 19 cm",
    config: { shade: "disc", stem: "short", finish: "ivory" },
    glow: glow(63, 63),
  },
  {
    slug: "trace",
    name: "Trace",
    category: "wall",
    collection: "evening-objects",
    price: 22000,
    stock: 14,
    image: "/images/trace.webp",
    summary:
      "An opal sphere and circular backplate bring a small, diffused glow to a hallway or bedside.",
    material: "Opal glass, aged bronze",
    dimensions: "20 × 22 × 24 cm",
    config: { shade: "orbit", stem: "short", finish: "bronze" },
    glow: glow(39, 46, 62),
  },
  {
    slug: "axis",
    name: "Axis",
    category: "architectural",
    collection: "evening-objects",
    price: 39000,
    stock: 10,
    image: "/images/axis.webp",
    summary:
      "A slim upright with an opal head. Axis gives corners and wall surfaces a soft architectural wash.",
    material: "Anodized aluminum, opal glass",
    dimensions: "27 × 27 × 133 cm",
    config: { shade: "orbit", stem: "tall", finish: "charcoal" },
    glow: glow(12, 58),
  },
];
export const collections = [
  {
    slug: "study-in-light",
    name: "A Study in Light",
    description:
      "Ceramic, linen and bronze, shaped for the hours after daylight.",
    image: "/images/hero.webp",
  },
  {
    slug: "evening-objects",
    name: "Evening Objects",
    description: "Quiet forms that bring depth to the edges of a room.",
    image: "/images/room.webp",
  },
];
export const storeCurrency = "EGP";
export const money = (cents: number, currency: string = storeCurrency) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "EGP" ? "code" : "symbol",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
export const categoryName = (slug: string) =>
  categories.find((c) => c.slug === slug)?.name ?? slug;
export const intents = ["Reading", "Dining", "Ambient", "Hallway"] as const;
export function recommend(
  products: Product[],
  intent: string,
  budget: number,
  tone: "light" | "dark",
) {
  const preferences: Record<string, string[]> = {
    Reading: ["table", "floor", "wall"],
    Dining: ["pendant", "chandelier", "table"],
    Ambient: ["architectural", "floor", "table"],
    Hallway: ["wall", "architectural", "table"],
  };
  const tags = preferences[intent] ?? preferences.Ambient;
  const score = (p: Product) =>
    Math.max(0, 3 - tags.indexOf(p.category)) *
      (tags.includes(p.category) ? 10 : 0) +
    ((tone === "light"
      ? ["umber", "charcoal", "bronze"]
      : ["ivory", "bronze"]
    ).includes(p.config.finish)
      ? 1
      : 0);
  return products
    .filter((p) => p.stock > 0 && p.price <= budget)
    .sort((a, b) => Number(score(b)) - Number(score(a)) || a.price - b.price)
    .slice(0, 3);
}
