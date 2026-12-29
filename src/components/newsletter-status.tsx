"use client";
import { useSearchParams } from "next/navigation";
export function NewsletterStatus() {
  const status = useSearchParams().get("newsletter");
  return status === "joined" ? (
    <p role="status">You’re on the list.</p>
  ) : status === "error" ? (
    <p role="alert">Check your email address and try again.</p>
  ) : null;
}
