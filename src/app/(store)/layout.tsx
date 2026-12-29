import { Footer, Header, StructuredData } from "@/components/site";
import { origin, absolute } from "@/lib/seo";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
      <StructuredData
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Vesper",
          url: origin,
          logo: absolute("/favicon.svg"),
        }}
      />
    </>
  );
}
