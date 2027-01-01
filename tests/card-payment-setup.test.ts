import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { prepareCardPayment } from "../src/lib/card-payment-setup";

const connectionString = process.env.VESPER_CHECKOUT_TEST_DATABASE;
const config = {
  integrationId: 99,
  origin: "https://fixture.example.test",
  publicKey: "test",
  secret: "test",
  hmacSecret: "test",
};

test(
  "card setup is single-flight, retryable, and never opens a cancelled order",
  {
    skip: !connectionString,
  },
  async () => {
    assert.match(new URL(connectionString!).pathname, /^\/vesper_checkout_qa_/);
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    const id = randomUUID();
    const expires = new Date(Date.now() + 60000);
    try {
      await db.order.create({
        data: {
          id,
          email: "card-setup@example.test",
          items: [],
          total: 12345,
          currency: "EGP",
          shipping: {
            name: "Test Shopper",
            address: "123 Test Street",
            city: "Cairo",
            region: "Cairo",
            country: "EG",
            phone: "+201000000000",
            postal: "",
          },
          status: "AWAITING_PAYMENT",
          paymentMethod: "PAYMOB_CARD",
          paymentIntegrationId: config.integrationId,
          paymentExpiresAt: expires,
        },
      });
      const failed = await prepareCardPayment(db, id, config, async () => {
        throw Error("fixture timeout");
      });
      assert.equal(failed, null);
      assert.equal(
        (await db.order.findUniqueOrThrow({ where: { id } }))
          .paymentSetupLeaseUntil,
        null,
      );

      const entered = Promise.withResolvers<void>();
      const finish = Promise.withResolvers<void>();
      const payment = {
        paymentOrderId: String(Date.now()),
        paymentUrl: "https://fixture.example.test/payment",
        paymentExpiresAt: expires,
      };
      const setup = prepareCardPayment(db, id, config, async (_, request) => {
        assert.equal(request.total, 12345);
        entered.resolve();
        await finish.promise;
        return payment;
      });
      await entered.promise;
      try {
        assert.equal(
          await prepareCardPayment(db, id, config, async () =>
            assert.fail("overlapping provider call"),
          ),
          null,
        );
        assert.equal(
          (await db.order.findUniqueOrThrow({ where: { id } })).paymentOrderId,
          null,
        );
        await db.order.update({ where: { id }, data: { status: "CANCELLED" } });
      } finally {
        finish.resolve();
      }
      assert.equal(await setup, null);
      assert.equal(
        (await db.order.findUniqueOrThrow({ where: { id } })).paymentOrderId,
        null,
      );

      await db.order.update({
        where: { id },
        data: { status: "AWAITING_PAYMENT", paymentSetupLeaseUntil: null },
      });
      assert.equal(
        await prepareCardPayment(db, id, config, async () => payment),
        payment.paymentUrl,
      );
      assert.equal(
        await prepareCardPayment(db, id, config, async () =>
          assert.fail("duplicate provider call"),
        ),
        payment.paymentUrl,
      );
    } finally {
      await db.order.deleteMany({ where: { id } });
      await db.$disconnect();
    }
  },
);
