"use client";

import { useFormStatus } from "react-dom";
import { ArrowUpRight } from "lucide-react";

export function PlaceOrderButton({ unavailable }: { unavailable: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="button dark"
      disabled={pending || unavailable}
    >
      {pending ? "Placing test order…" : "Place test order"}{" "}
      <ArrowUpRight size={16} aria-hidden="true" />
    </button>
  );
}
