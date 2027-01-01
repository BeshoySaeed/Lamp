ALTER TYPE "OrderStatus" ADD VALUE 'REFUNDED';
ALTER TABLE "Order" ADD COLUMN "refundedAt" TIMESTAMP(3), ADD COLUMN "refundReference" TEXT;
CREATE INDEX "Order_isTest_createdAt_idx" ON "Order" ("isTest", "createdAt");
CREATE INDEX "Order_isTest_paidAt_idx" ON "Order" ("isTest", "paidAt");
CREATE INDEX "Order_isTest_refundedAt_idx" ON "Order" ("isTest", "refundedAt");
