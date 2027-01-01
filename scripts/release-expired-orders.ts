import "dotenv/config";
import { db } from "../src/lib/db";
import { releaseUnopenedCardOrders } from "../src/lib/expired-card-orders";

if (!db)
  throw Error("Configure PostgreSQL before running checkout maintenance.");
try {
  const result = await releaseUnopenedCardOrders(db);
  console.info("expired_card_order_release", result);
  if (result.failed) process.exitCode = 1;
} finally {
  await db.$disconnect();
}
