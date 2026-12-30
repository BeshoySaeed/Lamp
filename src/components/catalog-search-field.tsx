"use client";

import { Search } from "lucide-react";
import { useId, useRef, useState } from "react";
import Link from "@/components/activity-link";
import {
  catalogSuggestions,
  suggestionHref,
  type CatalogSuggestionEntry,
} from "@/lib/catalog-search";

export function CatalogSearchField({
  entries,
  initialQuery,
  formId,
  path,
}: {
  entries: CatalogSuggestionEntry[];
  initialQuery: string;
  formId: string;
  path: string;
}) {
  const [value, setValue] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const suggestions =
    open && value.trim() ? catalogSuggestions(entries, value) : [];
  return (
    <div
      className="catalog-search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          input.current?.focus();
          setOpen(false);
        }
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        {path === "/search" ? "Search storefront" : "Search lamps"}
      </label>
      <div className="catalog-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          ref={input}
          id={inputId}
          form={formId}
          type="search"
          name="q"
          value={value}
          placeholder={
            path === "/search"
              ? "Try linen, pendant or reading corner"
              : "Search name, material or lamp type"
          }
          maxLength={80}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
          }}
        />
        <button form={formId} className="button dark">
          Search
        </button>
      </div>
      {suggestions.length > 0 && (
        <ul
          className="catalog-suggestions"
          aria-label={
            path === "/search"
              ? "Lamp search suggestions"
              : "Search suggestions"
          }
        >
          {suggestions.map((suggestion) => (
            <li
              key={
                suggestion.kind + ":" + (suggestion.slug ?? suggestion.label)
              }
            >
              <Link
                href={suggestionHref(path, suggestion)}
                prefetch={false}
                onClick={() => setOpen(false)}
              >
                <span>{suggestion.label}</span>
                <small>{suggestion.kind}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
