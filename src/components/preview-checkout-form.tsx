"use client";

import { useActionState } from "react";
import { checkout } from "@/app/actions";
import { CheckoutFormError, CheckoutInput, useCheckoutFocus } from "@/components/checkout-fields";
import { PlaceOrderButton } from "@/components/place-order-button";

export function PreviewCheckoutForm({
  token,
  quote,
  userName,
  userEmail,
  discount,
  unavailable,
}: {
  token: string;
  quote: string;
  userName?: string;
  userEmail?: string;
  discount: boolean;
  unavailable: boolean;
}) {
  const [feedback, submit] = useActionState(checkout, {});
  const form = useCheckoutFocus(feedback);
  const { errors, message } = feedback;
  return (
    <form ref={form} action={submit} className="stack-form" noValidate>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="quote" value={quote} />
      <CheckoutFormError message={message} />
      <CheckoutInput name="name" label="Full name" autoComplete="name" required
        initialValue={userName} minLength={2} maxLength={100} error={errors?.name} />
      <CheckoutInput name="email" label="Email" type="email" autoComplete="email" required
        initialValue={userEmail} maxLength={254} error={errors?.email} />
      <CheckoutInput name="address" label="Street address" autoComplete="street-address"
        required minLength={5} maxLength={180} error={errors?.address} />
      <CheckoutInput name="city" label="City" autoComplete="address-level2" required
        minLength={2} maxLength={100} error={errors?.city} />
      <CheckoutInput name="postal" label="Postal code" autoComplete="postal-code"
        required minLength={3} maxLength={15} error={errors?.postal} />
      {discount && <CheckoutInput name="discount" label="Discount code (optional)"
        maxLength={32} error={errors?.discount} />}
      <PlaceOrderButton unavailable={unavailable} />
    </form>
  );
}
