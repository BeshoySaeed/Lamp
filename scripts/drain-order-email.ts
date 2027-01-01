import "dotenv/config";
import { db } from "../src/lib/db";
import { drainOrderMessages } from "../src/lib/order-messages";
import { emailDeliveryConfig } from "../src/lib/transactional-email";

const config = emailDeliveryConfig();
if (!db || !config)
  throw Error(
    "Configure PostgreSQL and transactional email before starting the order email worker.",
  );
try {
  const result = await drainOrderMessages(db, config);
  console.info("order_email_batch", result);
  if (result.failed) process.exitCode = 1;
} finally {
  await db.$disconnect();
}
