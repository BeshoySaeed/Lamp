import { Suspense } from "react";
import { NewsletterStatus } from "./newsletter-status";
import Link from "@/components/activity-link";
import { ArrowUpRight } from "lucide-react";
import { HeaderTools } from "./shopping";
import { HeaderNavigation } from "./header-navigation";
import { subscribe } from "@/app/actions";

export const brand = "VESPER";
export function Mark() {
  return (
    <span className="wordmark">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      VESPER
    </span>
  );
}
export function Header() {
  return (
    <header className="site-header">
      <div className="wrap header-grid">
        <Link href="/" aria-label="Vesper home">
          <Mark />
        </Link>
        <HeaderNavigation />
        <HeaderTools />
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <Link href="/" aria-label="Vesper home">
            <Mark />
          </Link>
          <p>Modular lighting for the way you live.</p>
        </div>
        <nav aria-label="Shop and tools">
          <strong>Shop &amp; tools</strong>
          <Link href="/shop">Shop</Link>
          <Link href="/studio">Lamp Studio</Link>
          <Link href="/room-preview">Room Preview</Link>
          <Link href="/collections">Collections</Link>
        </nav>
        <nav aria-label="Explore Vesper">
          <strong>Explore Vesper</strong>
          <Link href="/about">About</Link>
          <Link href="/inspiration">Inspiration</Link>
          <Link href="/journal">Journal</Link>
        </nav>
        <nav aria-label="Support">
          <strong>Support</strong>
          <Link href="/faq">FAQ</Link>
          <Link href="/shipping-returns">Shipping &amp; Returns</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/account">Account</Link>
          <Link href="/wishlist">Wishlist</Link>
        </nav>
        <nav aria-label="Policies and accessibility">
          <strong>Policies &amp; accessibility</strong>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/accessibility">Accessibility</Link>
        </nav>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} Vesper Studio</span>
        <span>EGP</span>
      </div>
    </footer>
  );
}
export function Newsletter({ title, copy }: { title: string; copy: string }) {
  return (
    <section className="newsletter" id="newsletter">
      <div className="wrap newsletter-inner">
        <div>
          <p className="eyebrow">VESPER NOTES</p>
          <h2>{title}</h2>
          <p>{copy}</p>
        </div>
        <form action={subscribe}>
          <label htmlFor="newsletter-email">Email address</label>
          <div className="inline-field">
            <input
              id="newsletter-email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
              maxLength={254}
            />
            <button className="button gold">
              Subscribe <ArrowUpRight size={16} />
            </button>
          </div>
          <Suspense>
            <NewsletterStatus />
          </Suspense>
        </form>
      </div>
    </section>
  );
}
export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      {items.map((item) => (
        <span key={item.label}>
          <span aria-hidden="true">/</span>
          {item.href ? (
            <Link href={item.href}>{item.label}</Link>
          ) : (
            <span aria-current="page">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
export function PageIntro({
  label,
  title,
  description,
}: {
  label?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="page-intro">
      {label && <p className="eyebrow">{label}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
export function StructuredData({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
