"use client";
import { useActionState, useRef } from "react";
import { AlertCircle, Trash2 } from "lucide-react";
import {
  permanentlyDelete,
  type DeleteState,
} from "@/app/admin/delete-actions";
import type { DeleteBlockers, DeleteTarget } from "@/lib/catalog-deletion";

const blockerMessages = {
  lamps:
    "A lamp uses this part in its standard build or compatibility rules, including archived lamps.",
  configurations: "A saved lamp configuration uses this item.",
  carts: "A shopping bag contains this item.",
  orders: "An order contains this item, including cancelled or test orders.",
  wishlists: "A customer has this product in a wishlist.",
  reviews: "This product has a customer review.",
} satisfies Record<keyof DeleteBlockers, string>;

function Blockers({ value }: { value: DeleteBlockers }) {
  return (
    <ul className="ops-delete-reasons">
      {(Object.keys(blockerMessages) as (keyof DeleteBlockers)[])
        .filter((key) => value[key])
        .map((key) => (
          <li key={key}>{blockerMessages[key]}</li>
        ))}
    </ul>
  );
}

export function PermanentDelete({
  target,
  name,
  blockers,
}: {
  target: DeleteTarget;
  name: string;
  blockers: DeleteBlockers;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(
    permanentlyDelete,
    {} as DeleteState,
  );
  const blocked = Object.values(blockers).some(Boolean);

  return (
    <div className="ops-form">
      {blocked ? (
        <div className="ops-delete-blocked">
          <p>
            <AlertCircle size={17} aria-hidden="true" /> Permanent deletion is
            blocked
          </p>
          <Blockers value={blockers} />
        </div>
      ) : (
        <p className="ops-help">
          Permanently remove this archived {target.kind} and its gallery.
        </p>
      )}
      <div className="ops-form-actions">
        <button
          type="button"
          className="ops-button ops-destructive"
          disabled={blocked}
          onClick={() => dialog.current?.showModal()}
        >
          <Trash2 size={16} aria-hidden="true" /> Delete permanently
        </button>
      </div>
      <dialog
        ref={dialog}
        className="ops-delete-dialog"
        aria-labelledby="catalog-delete-title"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <form action={action} className="ops-form">
          <h2 id="catalog-delete-title">Delete {name} permanently?</h2>
          <p>
            This removes the {target.kind} and its gallery. This action cannot
            be undone.
          </p>
          <input type="hidden" name="kind" value={target.kind} />
          <input type="hidden" name="id" value={target.id} />
          <input type="hidden" name="confirmed" value="yes" />
          {(state.message || state.blockers) && (
            <div role="alert" className="ops-delete-blocked">
              <p>{state.message ?? "Permanent deletion is blocked"}</p>
              {state.blockers && <Blockers value={state.blockers} />}
            </div>
          )}
          <div className="ops-form-actions">
            <button
              type="button"
              className="ops-button"
              disabled={pending}
              onClick={() => dialog.current?.close()}
              autoFocus
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ops-button ops-destructive"
              disabled={pending}
            >
              {pending ? "Checking…" : "Delete permanently"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
