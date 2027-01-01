import { checkoutOrigin } from "@/lib/egypt-delivery";

export function emailDeliveryConfig() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.TRANSACTIONAL_EMAIL_FROM;
  const origin = checkoutOrigin();
  return key && from && origin?.startsWith("https:")
    ? { key, from, origin }
    : null;
}

export async function sendTransactionalEmail(
  config: NonNullable<ReturnType<typeof emailDeliveryConfig>>,
  message: {
    to: string;
    subject: string;
    text: string;
    idempotencyKey: string;
  },
) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    headers: {
      Authorization: "Bearer " + config.key,
      "Content-Type": "application/json",
      "Idempotency-Key": message.idempotencyKey,
    },
    body: JSON.stringify({
      from: config.from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
    }),
  });
  if (!response.ok)
    throw Error("Email delivery rejected with status " + response.status);
}
