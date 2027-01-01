"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { CheckoutFeedback, CheckoutField } from "@/lib/checkout-feedback";

export function useCheckoutFocus(feedback: CheckoutFeedback) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const invalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalid ?? form.current?.querySelector<HTMLElement>("[data-checkout-error]"))?.focus();
  }, [feedback]);
  return form;
}

export function checkoutFieldAttributes(
  name: CheckoutField,
  error?: string,
  note?: string,
) {
  return {
    id: "checkout-" + name,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [note, error && "checkout-" + name + "-error"]
      .filter(Boolean).join(" ") || undefined,
  };
}

export function CheckoutFieldError({ name, error }: { name: CheckoutField; error?: string }) {
  if (!error) return null;
  return <p id={"checkout-" + name + "-error"} className="checkout-error">{error}</p>;
}

export function CheckoutFormError({ message }: { message?: string }) {
  if (!message) return null;
  return <p role="alert" tabIndex={-1} data-checkout-error className="checkout-error">{message}</p>;
}

export function CheckoutInput({
  name,
  label,
  initialValue = "",
  error,
  note,
  ...props
}: Pick<ComponentProps<"input">, "type" | "autoComplete" | "required" | "maxLength" | "minLength"> & {
  name: CheckoutField;
  label: string;
  initialValue?: string;
  error?: string;
  note?: string;
}) {
  const [value, setValue] = useState(initialValue);
  const noteId = note ? "checkout-" + name + "-note" : undefined;
  const attributes = checkoutFieldAttributes(name, error, noteId);
  return (
    <div>
      <label htmlFor={attributes.id}>{label}</label>
      <input {...props} {...attributes} name={name} value={value}
        onChange={(event) => setValue(event.target.value)} />
      {note && <p className="form-note" id={noteId}>{note}</p>}
      <CheckoutFieldError name={name} error={error} />
    </div>
  );
}
