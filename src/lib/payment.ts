export interface PaymentProvider {
  confirm(input: {
    orderId: string;
    amount: number;
    currency: "USD" | "EGP";
  }): {
    reference: string;
    mode: "test";
  };
}
export function paymentProvider(): PaymentProvider {
  if ((process.env.PAYMENT_MODE ?? "test") !== "test")
    throw Error("Payment provider is not configured.");
  return {
    confirm({ orderId, amount }) {
      if (!Number.isSafeInteger(amount) || amount < 0)
        throw Error("Invalid payment total.");
      return { reference: "test_" + orderId, mode: "test" };
    },
  };
}
