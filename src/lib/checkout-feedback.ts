import type { ZodError } from "zod";

export type CheckoutField =
  | "name" | "email" | "address" | "city" | "postal" | "discount"
  | "country" | "deliveryCity" | "region" | "phone" | "method";

export type CheckoutFeedback = {
  errors?: Partial<Record<CheckoutField, string>>;
  message?: string;
};

export const checkoutMessages = {
  delivery:
    "The delivery fee changed. Review the updated total before placing your order.",
  payment:
    "This payment method is temporarily unavailable. Try again or choose cash on delivery if available.",
  changed:
    "Your bag or its prices changed. Review the updated order summary before placing your order.",
  discount:
    "That discount code is invalid or expired. Enter another code or leave the field blank.",
  unavailable:
    "Your order could not be placed. Check your bag for unavailable items or try again.",
  limited: "Too many checkout attempts. Wait a few minutes before trying again.",
};

export function checkoutValidation(
  error: ZodError,
  form: FormData,
  delivery = false,
): CheckoutFeedback {
  const errors: NonNullable<CheckoutFeedback["errors"]> = {};
  let message: string | undefined;
  for (const issue of error.issues) {
    const length = issue.code === "too_big";
    switch (issue.path[0]) {
      case "name":
        errors.name = length ? "Use 100 characters or fewer for your name." : "Enter your full name (at least 2 characters).";
        break;
      case "email":
        errors.email = length ? "Use 254 characters or fewer for your email." : "Enter a valid email address.";
        break;
      case "address":
        errors.address = length ? "Use 180 characters or fewer for your street address." : "Enter your street address (at least 5 characters).";
        break;
      case "city":
        if (delivery && !form.get("country")) break;
        if (delivery && !form.get("deliveryFee")) {
          errors.deliveryCity = "Choose a delivery city or district.";
        } else {
          errors.city = length ? "Use 100 characters or fewer for your city." : "Enter your city (at least 2 characters).";
        }
        break;
      case "postal":
        errors.postal = delivery
          ? "Use 16 characters or fewer for the postal code."
          : "Enter a postal code with 3 to 15 characters.";
        break;
      case "discount":
        errors.discount = "Use 32 characters or fewer for the discount code.";
        break;
      case "country":
        errors.country = "Choose a delivery country.";
        break;
      case "deliveryCity":
        errors.deliveryCity = "Choose a delivery city or district.";
        break;
      case "region":
        errors.region = "Use 80 characters or fewer for the state or governorate.";
        break;
      case "phone":
        errors.phone = issue.code === "too_big"
          ? "Use 30 characters or fewer for your phone number."
          : checkoutPhoneError(form.get("country"));
        break;
      case "method":
        if (form.get("country")) errors.method = "Choose a payment method.";
        break;
      case "deliveryFee":
        if (form.get("country") && (!form.get("city") || form.get("deliveryFee") === "")) {
          errors.deliveryCity = "Choose a delivery city or district.";
        } else if (form.get("country")) {
          message = checkoutMessages.delivery;
        }
        break;
      default:
        message = checkoutMessages.changed;
    }
  }
  return { errors, message };
}

export function checkoutPhoneError(country: FormDataEntryValue | null) {
  return country === "EG"
    ? "Enter a valid Egyptian mobile number (11 digits or +20 followed by 10 digits)."
    : "Enter a valid phone number starting with + and the country calling code.";
}
