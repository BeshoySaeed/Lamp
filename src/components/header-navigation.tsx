"use client";

import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Link from "@/components/activity-link";

const primaryLinks = [
  ["Shop", "/shop"],
  ["Collections", "/collections"],
  ["Lamp Studio", "/studio"],
  ["Room Preview", "/room-preview"],
] as const;

const mobileLinks = [
  ...primaryLinks,
  ["Inspiration", "/inspiration"],
  ["Account", "/account"],
] as const;

export function HeaderNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav
      className={onNavigate ? "mobile-links" : "primary-nav"}
      aria-label={onNavigate ? "Mobile navigation" : "Primary"}
    >
      {(onNavigate ? mobileLinks : primaryLinks).map(([name, href]) => (
        <Link
          key={href}
          href={href}
          onNavigate={onNavigate}
          aria-current={pathname === href ? "page" : undefined}
          data-active={
            pathname === href || pathname.startsWith(href + "/") || undefined
          }
        >
          {name}
          {onNavigate && <ChevronRight size={17} aria-hidden="true" />}
        </Link>
      ))}
    </nav>
  );
}
