"use client";

import { useSyncExternalStore } from "react";
import { useAccountLink } from "@/app/account-security-actions";

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export function AccountLinkForm({ purpose }: { purpose: "reset" | "verify" }) {
  const token = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
  const reset = purpose === "reset";
  return (
    <form className="stack-form" action={useAccountLink}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="purpose" value={purpose} />
      {reset && (
        <>
          <label>
            New password
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
        </>
      )}
      <button
        type="submit"
        disabled={!/^[a-f0-9]{64}$/.test(token)}
        className="button dark"
      >
        {reset ? "Save new password" : "Verify email"}
      </button>
    </form>
  );
}
