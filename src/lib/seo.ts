import type { Metadata } from "next";
export const origin = new URL(process.env.APP_URL ?? "http://localhost:3000")
  .origin;
export const absolute = (path: string) => new URL(path, origin).href;
export const organizationId = () => absolute("/#organization");
export const websiteId = () => absolute("/#website");

export function productTitle(name: string, category: string) {
  const types: Record<string, string> = {
    table: "Table Lamp",
    floor: "Floor Lamp",
    pendant: "Pendant Light",
    wall: "Wall Light",
    chandelier: "Chandelier",
    architectural: "Architectural Lamp",
  };
  const type = types[category];
  return !type || name.toLowerCase().includes(type.toLowerCase())
    ? name
    : name + " " + type;
}
export function seo(
  title: string,
  description: string,
  path: string,
  image: string | { url: string; alt?: string } | null = "/images/hero.webp",
  privatePage = false,
): Metadata {
  const socialImage = !image
    ? undefined
    : typeof image === "string"
      ? { url: absolute(image) }
      : { ...image, url: absolute(image.url) };
  const brandedTitle = title + " | Vesper";
  return {
    title,
    description,
    alternates: { canonical: absolute(path) },
    robots: privatePage ? { index: false, follow: false } : undefined,
    openGraph: {
      title: brandedTitle,
      description,
      url: absolute(path),
      images: socialImage ? [socialImage] : undefined,
      siteName: "Vesper",
    },
    twitter: {
      card: socialImage ? "summary_large_image" : "summary",
      title: brandedTitle,
      description,
      images: socialImage ? [socialImage] : undefined,
    },
  };
}
export function crumbData(parts: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...parts].map(
      (part, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: part.name,
        item: absolute(part.path),
      }),
    ),
  };
}
