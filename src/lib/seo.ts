import type { Metadata } from "next";
export const origin = process.env.APP_URL ?? "http://localhost:3000";
export const absolute = (path: string) => new URL(path, origin).href;
export function seo(
  title: string,
  description: string,
  path: string,
  image = "/images/hero.webp",
  privatePage = false,
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: absolute(path) },
    robots: privatePage ? { index: false, follow: false } : undefined,
    openGraph: {
      title: title + " | Vesper",
      description,
      url: absolute(path),
      images: [{ url: absolute(image) }],
      siteName: "Vesper",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [absolute(image)],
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
