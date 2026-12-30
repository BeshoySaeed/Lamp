ALTER TYPE "OrderStatus" ADD VALUE 'AWAITING_PAYMENT';
ALTER TYPE "OrderStatus" ADD VALUE 'CONFIRMED';
ALTER TYPE "OrderStatus" ADD VALUE 'DELIVERED';

CREATE TYPE "OrderPaymentMethod" AS ENUM ('TEST', 'CASH_ON_DELIVERY', 'PAYMOB_CARD');
ALTER TABLE "Order"
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'USD',
  ADD COLUMN "deliveryFee" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "isTest" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "paymentMethod" "OrderPaymentMethod" NOT NULL DEFAULT 'TEST',
  ADD COLUMN "paymentOrderId" TEXT,
  ADD COLUMN "paymentIntegrationId" INTEGER,
  ADD COLUMN "paymentTransactionId" TEXT,
  ADD COLUMN "paymentUrl" TEXT,
  ADD COLUMN "paymentExpiresAt" TIMESTAMP(3),
  ADD COLUMN "paidAt" TIMESTAMP(3),
  ADD COLUMN "trackingReference" TEXT;
CREATE UNIQUE INDEX "Order_paymentOrderId_key" ON "Order"("paymentOrderId");
CREATE UNIQUE INDEX "Order_paymentTransactionId_key" ON "Order"("paymentTransactionId");

CREATE TABLE "DeliveryCountry" (
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "defaultFee" INTEGER CHECK ("defaultFee" >= 0),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "cash" BOOLEAN NOT NULL DEFAULT true,
  "card" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "DeliveryCountry_pkey" PRIMARY KEY ("code")
);
INSERT INTO "DeliveryCountry" ("code", "name") VALUES ('EG', 'Egypt');

CREATE TABLE "DeliveryCity" (
  "id" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL REFERENCES "DeliveryCountry"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
  "region" TEXT NOT NULL DEFAULT '',
  "city" TEXT NOT NULL,
  "fee" INTEGER NOT NULL CHECK ("fee" >= 0),
  "active" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "DeliveryCity_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DeliveryCity_countryCode_region_city_key" ON "DeliveryCity"("countryCode", "region", "city");
