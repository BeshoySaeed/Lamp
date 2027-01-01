import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { checkoutOrigin } from "@/lib/egypt-delivery";

const base = "https://accept.paymob.com";
const lifetimeSeconds = 3600;
const providerId = z
  .union([
    z.number().int().positive().safe(),
    z.string().regex(/^[1-9]\d{0,19}$/),
  ])
  .transform(String);
const intentionResponse = z.object({
  intention_order_id: providerId,
  client_secret: z.string().min(1).max(500),
});

export function paymobConfig(test: boolean) {
  const secret = process.env.PAYMOB_SECRET_KEY;
  const publicKey = process.env.PAYMOB_PUBLIC_KEY;
  const hmacSecret = process.env.PAYMOB_HMAC_SECRET;
  const integrationId = Number(process.env.PAYMOB_CARD_INTEGRATION_ID);
  const origin = checkoutOrigin();
  const mode = test ? "test" : "live";
  if (
    !origin?.startsWith("https:") ||
    !(
      secret?.startsWith("sk_" + mode + "_") ||
      secret?.startsWith("egy_sk_" + mode + "_")
    ) ||
    !publicKey?.startsWith("egy_pk_" + mode + "_") ||
    !hmacSecret ||
    !Number.isSafeInteger(integrationId) ||
    integrationId <= 0
  )
    return null;
  return { secret, hmacSecret, publicKey, integrationId, origin };
}

export async function startPaymobPayment(
  config: NonNullable<ReturnType<typeof paymobConfig>>,
  order: {
    id: string;
    reference?: string;
    total: number;
    name: string;
    email: string;
    phone: string;
    address: string;
    country: string;
    city: string;
    region: string;
    postal: string;
  },
) {
  const [firstName, ...lastName] = order.name.split(/\s+/);
  const response = await fetch(base + "/v1/intention/", {
    method: "POST",
    headers: {
      Authorization: "Token " + config.secret,
      "Content-Type": "application/json",
    },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
    body: JSON.stringify({
      amount: order.total,
      currency: "EGP",
      payment_methods: [config.integrationId],
      billing_data: {
        first_name: firstName,
        last_name: lastName.join(" ") || firstName,
        email: order.email,
        phone_number: order.phone,
        street: order.address,
        country: order.country,
        city: order.city,
        state: order.region || order.city,
        postal_code: order.postal || "NA",
        building: "NA",
        floor: "NA",
        apartment: "NA",
      },
      special_reference: order.reference ?? order.id,
      expiration: lifetimeSeconds,
      notification_url: config.origin + "/api/paymob/webhook",
      redirection_url: config.origin + "/api/paymob/return",
    }),
  });
  if (!response.ok) throw Error("Paymob intention request failed");
  const payment = intentionResponse.parse(await response.json());
  const url = new URL("/unifiedcheckout/", base);
  url.searchParams.set("publicKey", config.publicKey);
  url.searchParams.set("clientSecret", payment.client_secret);
  return {
    paymentOrderId: payment.intention_order_id,
    paymentUrl: url.href,
    paymentExpiresAt: new Date(Date.now() + lifetimeSeconds * 1000),
  };
}

const transaction = z.object({
  id: providerId,
  amount_cents: z.number().int().nonnegative().safe(),
  currency: z.string(),
  created_at: z.string(),
  error_occured: z.boolean(),
  has_parent_transaction: z.boolean(),
  integration_id: z.number().int(),
  is_3d_secure: z.boolean(),
  is_auth: z.boolean(),
  is_capture: z.boolean(),
  is_refunded: z.boolean(),
  is_standalone_payment: z.boolean(),
  is_voided: z.boolean(),
  order: z.object({ id: providerId }),
  owner: z.union([z.number(), z.string()]).nullish(),
  pending: z.boolean(),
  source_data: z.object({
    pan: z.string().nullish(),
    sub_type: z.string().nullish(),
    type: z.string().nullish(),
  }),
  success: z.boolean(),
});

export function verifyPaymobTransaction(
  body: unknown,
  signature: string,
  secret: string,
) {
  if (!/^[a-f\d]{128}$/i.test(signature)) return null;
  const event = z
    .object({ type: z.literal("TRANSACTION"), obj: transaction })
    .safeParse(body);
  if (!event.success) return null;
  const data = event.data.obj;
  const fields = [
    data.amount_cents,
    data.created_at,
    data.currency,
    data.error_occured,
    data.has_parent_transaction,
    data.id,
    data.integration_id,
    data.is_3d_secure,
    data.is_auth,
    data.is_capture,
    data.is_refunded,
    data.is_standalone_payment,
    data.is_voided,
    data.order.id,
    data.owner,
    data.pending,
    data.source_data.pan,
    data.source_data.sub_type,
    data.source_data.type,
    data.success,
  ];
  const mac = createHmac("sha512", secret).update(fields.join("")).digest();
  return timingSafeEqual(mac, Buffer.from(signature, "hex")) ? data : null;
}

export function isCompletedCardSale(
  data: NonNullable<ReturnType<typeof verifyPaymobTransaction>>,
) {
  return (
    data.success &&
    !data.pending &&
    !data.error_occured &&
    !data.has_parent_transaction &&
    !data.is_auth &&
    !data.is_refunded &&
    !data.is_voided &&
    data.is_standalone_payment &&
    data.source_data.type === "card" &&
    data.currency === "EGP"
  );
}
