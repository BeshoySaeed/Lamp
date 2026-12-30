export const checkoutOrigin = () => {
  const origin = process.env.APP_URL;
  return origin ? (URL.parse(origin)?.origin ?? null) : null;
};

export function egyptCheckoutMode() {
  switch (process.env.PAYMENT_MODE ?? "test") {
    case "egypt-sandbox":
      return "sandbox";
    case "egypt":
      return process.env.EGYPT_PRICES_APPROVED === "1" &&
        checkoutOrigin()?.startsWith("https://")
        ? "live"
        : "closed";
    case "test":
      return "preview";
    default:
      return "closed";
  }
}
