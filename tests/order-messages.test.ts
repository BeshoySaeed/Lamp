import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  drainOrderMessages,
  enqueueOrderMessage,
} from "../src/lib/order-messages";

const connectionString = process.env.VESPER_CHECKOUT_TEST_DATABASE;

test(
  "order mail is deduplicated, retried and sent by one worker",
  { skip: !connectionString },
  async () => {
    assert.match(new URL(connectionString!).pathname, /^\/vesper_checkout_qa_/);
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    const previousOrigin = process.env.APP_URL;
    const origin = "https://mail-fixture.example.test";
    process.env.APP_URL = origin;
    const id = randomUUID();
    try {
      const order = await db.order.create({
        data: {
          id,
          email: "order-notice@example.test",
          items: [],
          shipping: {},
          currency: "EGP",
          total: 28050,
          paymentMethod: "CASH_ON_DELIVERY",
          status: "CONFIRMED",
          isTest: false,
        },
      });
      await enqueueOrderMessage(db, { ...order, isTest: true }, "confirmed");
      assert.equal(await db.orderMessage.count({ where: { orderId: id } }), 0);
      await Promise.all([
        enqueueOrderMessage(db, order, "confirmed"),
        enqueueOrderMessage(db, order, "confirmed"),
      ]);
      const message = await db.orderMessage.findUniqueOrThrow({
        where: { id: id + ":confirmed" },
      });
      assert.match(message.body, /Cash due at delivery/);
      const config = { origin, key: "fixture", from: "fixture@example.test" };
      assert.equal(
        (
          await drainOrderMessages(db, config, async () => {
            throw Error("fixture");
          })
        ).failed,
        1,
      );
      assert.equal(
        (await db.orderMessage.findUniqueOrThrow({ where: { id: message.id } }))
          .attempts,
        1,
      );
      await db.orderMessage.update({
        where: { id: message.id },
        data: { availableAt: new Date(0) },
      });
      let sends = 0;
      const send = async (
        _config: typeof config,
        payload: { idempotencyKey: string },
      ) => {
        sends++;
        assert.equal(payload.idempotencyKey, message.id);
      };
      await Promise.all([
        drainOrderMessages(db, config, send),
        drainOrderMessages(db, config, send),
      ]);
      assert.equal(sends, 1);
      assert.ok(
        (await db.orderMessage.findUniqueOrThrow({ where: { id: message.id } }))
          .sentAt,
      );
    } finally {
      await db.order.deleteMany({ where: { id } });
      await db.$disconnect();
      if (previousOrigin == null) delete process.env.APP_URL;
      else process.env.APP_URL = previousOrigin;
    }
  },
);

test(
  "shipment waits for confirmed email through retry and concurrent drains",
  { skip: !connectionString },
  async () => {
    assert.match(new URL(connectionString!).pathname, /^\/vesper_checkout_qa_/);
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
    const previousOrigin = process.env.APP_URL;
    const origin = "https://mail-fixture.example.test";
    process.env.APP_URL = origin;
    const ids = [randomUUID(), randomUUID(), randomUUID()];
    const [orderId, readyId, missingId] = ids;
    const confirmation = orderId + ":confirmed";
    const shipment = orderId + ":shipped";
    const config = { origin, key: "fixture", from: "fixture@example.test" };
    const sent: string[] = [];
    try {
      for (const id of ids) {
        const order = await db.order.create({
          data: {
            id,
            email: "order-sequence@example.test",
            items: [],
            shipping: {},
            currency: "EGP",
            total: 28050,
            paymentMethod: "CASH_ON_DELIVERY",
            status: "SHIPPED",
            isTest: false,
          },
        });
        await enqueueOrderMessage(db, order, "shipped");
        if (id !== missingId) await enqueueOrderMessage(db, order, "confirmed");
      }
      await db.orderMessage.update({
        where: { id: readyId + ":confirmed" },
        data: { sentAt: new Date() },
      });
      const first = await drainOrderMessages(db, config, async (_, message) => {
        if (message.idempotencyKey === confirmation) throw Error("Provider unavailable");
        sent.push(message.idempotencyKey);
      });
      assert.deepEqual(first, { sent: 1, failed: 1 });
      assert.deepEqual(sent, [readyId + ":shipped"]);
      const remember = async (_: typeof config, message: { idempotencyKey: string }) => {
        sent.push(message.idempotencyKey);
      };
      assert.deepEqual(await drainOrderMessages(db, config, remember), { sent: 0, failed: 0 });

      await db.orderMessage.update({
        where: { id: confirmation },
        data: { availableAt: new Date(0), attempts: 6 },
      });
      await drainOrderMessages(db, config, async () => { throw Error("Still unavailable"); });
      assert.ok((await db.orderMessage.findUniqueOrThrow({ where: { id: confirmation } })).failedAt);
      assert.deepEqual(await drainOrderMessages(db, config, remember), { sent: 0, failed: 0 });

      await db.orderMessage.update({
        where: { id: confirmation },
        data: { availableAt: new Date(0), failedAt: null, attempts: 0 },
      });
      await drainOrderMessages(db, config, async (_, message) => {
        assert.equal(message.idempotencyKey, confirmation);
        assert.deepEqual(await drainOrderMessages(db, config, remember), { sent: 0, failed: 0 });
        await remember(config, message);
      });
      await Promise.all([
        drainOrderMessages(db, config, remember),
        drainOrderMessages(db, config, remember),
      ]);
      assert.deepEqual(sent, [readyId + ":shipped", confirmation, shipment]);
      assert.equal(
        (await db.orderMessage.findUniqueOrThrow({ where: { id: missingId + ":shipped" } })).attempts,
        0,
      );
    } finally {
      await db.order.deleteMany({ where: { id: { in: ids } } });
      await db.$disconnect();
      if (previousOrigin == null) delete process.env.APP_URL;
      else process.env.APP_URL = previousOrigin;
    }
  },
);
