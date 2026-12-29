"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "@/components/activity-link";
import Image from "next/image";
import {
  Search,
  ShoppingBag,
  UserRound,
  Menu,
  X,
  ArrowUpRight,
  Plus,
  Minus,
  Trash2,
} from "lucide-react";
import { withActivity } from "@/lib/site-activity";
import { money, type Configuration } from "@/lib/catalog";
import type { CartLine } from "@/lib/schema";

type Line = CartLine & {
  name: string;
  image?: string;
  unit: number;
  configuration: string;
  available: boolean;
};
type Summary = { items: Line[]; total: number };
const blank: Summary = { items: [], total: 0 };
const key = (line: CartLine) =>
  [line.slug, line.config.shade, line.config.stem, line.config.finish].join(
    "/",
  );
async function loadBag(): Promise<Summary> {
  return withActivity(async () => {
    const res = await fetch("/api/cart", { cache: "no-store" });
    if (!res.ok) throw Error("Your bag is temporarily unavailable.");
    return res.json();
  });
}
async function editBag(
  line: CartLine,
  operation: "add" | "set" | "remove",
): Promise<Summary> {
  return withActivity(async () => {
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ line, operation }),
    });
    const data = await res.json();
    if (!res.ok) throw Error(data.error ?? "Your bag could not be updated.");
    window.dispatchEvent(new CustomEvent("vesper:bag", { detail: data }));
    return data;
  });
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="modal-title">
        <h2>{title}</h2>
        <button
          onClick={onClose}
          className="icon-button"
          aria-label="Close dialog"
        >
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function HeaderTools() {
  const [open, setOpen] = useState<"search" | "menu" | "bag" | null>(null);
  const [summary, setSummary] = useState<Summary>();
  const [bagError, setBagError] = useState("");
  useEffect(() => {
    const update = (e: Event) => setSummary((e as CustomEvent<Summary>).detail);
    window.addEventListener("vesper:bag", update);
    return () => window.removeEventListener("vesper:bag", update);
  }, []);
  const count = summary?.items.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <div className="header-actions">
      <button
        className="icon-button mobile-menu"
        aria-label="Open navigation"
        onClick={() => setOpen("menu")}
      >
        <Menu size={21} />
      </button>
      <button
        className="icon-button"
        aria-label="Search lighting"
        onClick={() => setOpen("search")}
      >
        <Search size={19} />
      </button>
      <Link
        className="icon-button header-account"
        href="/account"
        aria-label="Customer account"
      >
        <UserRound size={19} />
      </Link>
      <button
        className="icon-button"
        aria-label="Open shopping bag"
        onClick={() => {
          setBagError("");
          setOpen("bag");
          loadBag()
            .then(setSummary)
            .catch((e) => setBagError(e.message));
        }}
      >
        <ShoppingBag size={19} />
        {count ? <span className="bag-count">{count}</span> : null}
      </button>
      {open === "search" && (
        <Modal title="Search lighting" onClose={() => setOpen(null)}>
          <form
            action="/search"
            className="inline-field"
            onSubmit={() => setOpen(null)}
          >
            <input
              name="q"
              aria-label="Search query"
              placeholder="Try linen, table or Forma"
              required
              maxLength={80}
            />
            <button className="button dark">Search</button>
          </form>
        </Modal>
      )}
      {open === "menu" && (
        <Modal title="Explore Vesper" onClose={() => setOpen(null)}>
          <nav className="mobile-links" aria-label="Mobile navigation">
            {[
              ["Shop", "/shop"],
              ["Collections", "/collections"],
              ["Lamp Studio", "/studio"],
              ["Room preview", "/room-preview"],
              ["Inspiration", "/inspiration"],
              ["Account", "/account"],
            ].map(([name, href]) => (
              <Link key={href} href={href} onClick={() => setOpen(null)}>
                {name}
                <ArrowUpRight size={17} />
              </Link>
            ))}
          </nav>
        </Modal>
      )}
      {open === "bag" && (
        <Modal title="Shopping bag" onClose={() => setOpen(null)}>
          {bagError ? (
            <p role="alert">{bagError}</p>
          ) : summary ? (
            <>
              <BagItems data={summary} onUpdate={setSummary} />
              <Link
                href="/cart"
                onClick={() => setOpen(null)}
                className="button dark"
              >
                View shopping bag <ArrowUpRight size={16} />
              </Link>
            </>
          ) : (
            <p role="status">Loading your bag…</p>
          )}
        </Modal>
      )}
    </div>
  );
}
export function AddToBag({
  slug,
  config,
  small = false,
  disabled = false,
}: {
  slug: string;
  config: Configuration;
  small?: boolean;
  disabled?: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">(
    "idle",
  );
  const [error, setError] = useState("");
  async function add() {
    setStatus("busy");
    try {
      await editBag({ slug, config, quantity: 1 }, "add");
      setStatus("done");
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Try again.");
    }
  }
  return (
    <>
      <button
        className={small ? "button outline small" : "button dark"}
        disabled={disabled || status === "busy"}
        onClick={add}
      >
        {disabled
          ? "Sold out"
          : status === "busy"
            ? "Adding…"
            : status === "done"
              ? "Add another"
              : "Add to bag"}{" "}
        {!small && <ShoppingBag size={17} />}
      </button>
      {status === "error" && (
        <span role="alert" className="form-note">
          {error}
        </span>
      )}
      {status === "done" && (
        <span role="status" className="sr-only">
          Added to shopping bag.
        </span>
      )}
    </>
  );
}
export function BagItems({
  data,
  onUpdate,
}: {
  data: Summary;
  onUpdate: (x: Summary) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function change(
    line: Line,
    operation: "set" | "remove",
    quantity = line.quantity,
  ) {
    setBusy(true);
    setError("");
    try {
      onUpdate(
        await editBag(
          { slug: line.slug, config: line.config, quantity },
          operation,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  if (!data.items.length) return <p>Your bag is empty.</p>;
  return (
    <>
      <div className="bag-list">
        {data.items.map((line) => (
          <div className="bag-line" key={key(line)}>
            {line.image && (
              <Image src={line.image} alt="" width={72} height={72} />
            )}
            <div>
              <Link href={"/shop/" + line.slug}>
                <strong>{line.name}</strong>
              </Link>
              <p>{line.configuration}</p>
              {!line.available && (
                <p role="status">This configuration is unavailable.</p>
              )}
              <div className="quantity">
                <button
                  className="icon-button"
                  aria-label={"Decrease " + line.name + " quantity"}
                  disabled={busy || line.quantity <= 1}
                  onClick={() => change(line, "set", line.quantity - 1)}
                >
                  <Minus size={15} />
                </button>
                <span>{line.quantity}</span>
                <button
                  className="icon-button"
                  aria-label={"Increase " + line.name + " quantity"}
                  disabled={busy || line.quantity >= 10}
                  onClick={() => change(line, "set", line.quantity + 1)}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
            <div className="bag-price">
              <strong>{money(line.quantity * line.unit)}</strong>
              <button
                className="icon-button"
                aria-label={"Remove " + line.name}
                disabled={busy}
                onClick={() => change(line, "remove")}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="subtotal">
        <span>Subtotal</span>
        <strong>{money(data.total)}</strong>
      </div>
    </>
  );
}
export function CartView({ initial = blank }: { initial?: Summary }) {
  const [data, setData] = useState(initial);
  return (
    <div className="cart-panel">
      <BagItems data={data} onUpdate={setData} />
      {data.items.length ? (
        <Link href="/checkout" className="button dark">
          Continue to checkout <ArrowUpRight size={17} />
        </Link>
      ) : (
        <Link href="/shop" className="button dark">
          Explore lighting <ArrowUpRight size={17} />
        </Link>
      )}
    </div>
  );
}
