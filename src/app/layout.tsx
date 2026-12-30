import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./activity.css";
import { SiteActivity } from "@/components/site-activity";
import { origin } from "@/lib/seo";

const manrope = localFont({
  src: "../../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  variable: "--font-manrope",
  weight: "200 800",
  display: "swap",
});
const playfair = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2",
      weight: "400 900",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2",
      weight: "400 900",
      style: "italic",
    },
  ],
  variable: "--font-playfair",
  display: "swap",
  preload: false,
});
export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: {
    default: "Vesper | Modular Architectural Lighting",
    template: "%s | Vesper",
  },
  description:
    "Explore Vesper lamps with interchangeable shades, structures and finishes. Design your own and see it in your room.",
  icons: { icon: "/favicon.svg" },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined,
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={manrope.variable + " " + playfair.variable}>
      <body>
        {children}
        <SiteActivity />
      </body>
    </html>
  );
}
