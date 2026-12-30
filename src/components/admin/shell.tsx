"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "@/components/activity-link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Box,
  ChevronRight,
  Layers3,
  LayoutDashboard,
  LogOut,
  Mail,
  FileText,
  Menu,
  MessageSquare,
  Shapes,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { logout } from "@/app/actions";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/products", label: "Products", icon: Box },
  { href: "/admin/parts", label: "Lamp parts", icon: Shapes },
  {
    href: "/admin/collections",
    label: "Categories & collections",
    icon: Layers3,
  },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/delivery", label: "Delivery rates", icon: Truck },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquare },
  { href: "/admin/content", label: "Storefront content", icon: FileText },
  { href: "/admin/inbox", label: "Inbox", icon: Mail },
];
function AdminNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="ops-links" aria-label="Admin navigation">
      {links.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          onClick={onNavigate}
        >
          <Icon size={18} aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const active =
    links.find((item) => item.href === pathname)?.label ?? "Dashboard";
  return (
    <div className="ops-shell">
      <a className="skip" href="#admin-main">
        Skip to dashboard content
      </a>
      <aside className="ops-sidebar" aria-label="Admin sidebar">
        <Link className="ops-brand" href="/admin">
          <span className="ops-monogram" aria-hidden="true">
            V
          </span>
          <span>
            <strong>VESPER</strong>
            <small>Store admin</small>
          </span>
        </Link>
        <AdminNav pathname={pathname} />
        <div className="ops-sidebar-bottom">
          <Link href="/" className="ops-side-action">
            <ArrowUpRight size={17} aria-hidden="true" /> View storefront
          </Link>
          <form action={logout}>
            <button type="submit" className="ops-side-action">
              <LogOut size={17} aria-hidden="true" /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="ops-workspace">
        <header className="ops-top">
          <div className="ops-top-left">
            <button
              type="button"
              className="ops-icon-button ops-mobile-trigger"
              aria-label="Open admin navigation"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="admin-mobile-menu"
              onClick={() => {
                dialog.current?.showModal();
                setMenuOpen(true);
              }}
            >
              <Menu size={21} aria-hidden="true" />
            </button>
            <nav className="ops-breadcrumb" aria-label="Admin breadcrumb">
              <Link href="/admin">Admin</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span aria-current="page">{active}</span>
            </nav>
          </div>
          <Link className="ops-top-link" href="/">
            Storefront <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </header>
        <main id="admin-main" className="ops-main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <dialog
        ref={dialog}
        id="admin-mobile-menu"
        className="ops-mobile-menu"
        aria-labelledby="admin-menu-title"
        onClose={() => setMenuOpen(false)}
      >
        <div className="ops-mobile-heading">
          <strong id="admin-menu-title">Store admin</strong>
          <button
            type="button"
            className="ops-icon-button"
            aria-label="Close admin navigation"
            onClick={() => dialog.current?.close()}
            autoFocus
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <AdminNav
          pathname={pathname}
          onNavigate={() => dialog.current?.close()}
        />
        <div className="ops-sidebar-bottom">
          <Link
            href="/"
            className="ops-side-action"
            onClick={() => dialog.current?.close()}
          >
            <ArrowUpRight size={17} aria-hidden="true" /> View storefront
          </Link>
          <form action={logout}>
            <button type="submit" className="ops-side-action">
              <LogOut size={17} aria-hidden="true" /> Sign out
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
