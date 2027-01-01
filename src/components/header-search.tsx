"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/activity-link";
import type { StorefrontSearchResult } from "@/lib/storefront-search";

export function HeaderSearch({
  close,
  dismiss,
}: {
  close: () => void;
  dismiss: () => void;
}) {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<{
    term: string;
    results: StorefrontSearchResult[] | null;
  }>();
  const input = useRef<HTMLInputElement>(null);
  const term = query.trim();
  useEffect(() => {
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!/[\p{L}\p{N}]/u.test(term)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await fetch(
          "/api/search?" + new URLSearchParams({ q: term }),
          {
            signal: controller.signal,
            credentials: "omit",
          },
        );
        if (!result.ok) throw new Error("Search unavailable");
        const results: StorefrontSearchResult[] = await result.json();
        if (!controller.signal.aborted) setResponse({ term, results });
      } catch {
        if (!controller.signal.aborted) setResponse({ term, results: null });
      }
    }, 120);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term]);
  const results = response?.term === term ? response.results : undefined;
  const browse =
    !/[\p{L}\p{N}]/u.test(term) || results?.length === 0 || results === null;

  return (
    <div className="header-search">
      <form action="/search" className="inline-field">
        <input
          ref={input}
          name="q"
          aria-label="Search query"
          type="search"
          value={query}
          placeholder="Try linen, pendant or reading corner"
          required
          maxLength={80}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              dismiss();
            }
          }}
        />
        <button className="button dark">Search</button>
      </form>
      <p
        className={
          results === null || results?.length === 0 ? "form-note" : "sr-only"
        }
        role="status"
      >
        {results === null
          ? "Suggestions are unavailable. You can still submit your search."
          : results?.length === 0
            ? "No suggestions match. Try another phrase or browse below."
            : results?.length
              ? results.length +
                (results.length === 1 ? " suggestion." : " suggestions.")
              : ""}
      </p>
      {!!results?.length && (
        <SuggestionLinks results={results} onNavigate={close} />
      )}
      {browse && (
        <nav className="header-search-browse" aria-label="Browse instead">
          <Link href="/shop" onNavigate={close}>
            Shop
          </Link>
          <Link href="/collections" onNavigate={close}>
            Collections
          </Link>
          <Link href="/journal" onNavigate={close}>
            Journal
          </Link>
        </nav>
      )}
    </div>
  );
}

export function SuggestionLinks({
  results,
  onNavigate,
}: {
  results: StorefrontSearchResult[];
  onNavigate?: () => void;
}) {
  return (
    <ul className="catalog-suggestions" aria-label="Search suggestions">
      {results.map(({ label, href, kind }) => (
        <li key={href}>
          <Link href={href} prefetch={false} onNavigate={onNavigate}>
            <span>{label}</span>
            <small>{kind}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
