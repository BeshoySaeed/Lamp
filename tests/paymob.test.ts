import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  isCompletedCardSale,
  startPaymobPayment,
  verifyPaymobTransaction,
} from "../src/lib/paymob";

test("validates the original Paymob POST values before accepting a card sale", () => {
  const secret = "disposable-test-secret";
  const payload = {
    type: "TRANSACTION",
    obj: {
      amount_cents: 38050,
      created_at: "2026-01-01T00:00:00Z",
      currency: "EGP",
      error_occured: false,
      has_parent_transaction: false,
      id: 7,
      integration_id: 9,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      order: { id: 99, merchant_order_id: "ignored" },
      owner: 66,
      pending: false,
      source_data: { pan: "1111", sub_type: "Visa", type: "card" },
      success: true,
    },
  };
  const signature = createHmac("sha512", secret)
    .update(
      "380502026-01-01T00:00:00ZEGPfalsefalse79truefalsefalsefalsetruefalse9966false1111Visacardtrue",
    )
    .digest("hex");
  const verified = verifyPaymobTransaction(payload, signature, secret);
  assert.ok(verified);
  assert.equal(verified.order.id, "99");
  assert.equal(isCompletedCardSale(verified), true);
  assert.equal(isCompletedCardSale({ ...verified, pending: true }), false);
  assert.equal(isCompletedCardSale({ ...verified, is_auth: true }), false);
  assert.equal(
    isCompletedCardSale({ ...verified, has_parent_transaction: true }),
    false,
  );
  assert.equal(
    verifyPaymobTransaction(
      { ...payload, obj: { ...payload.obj, amount_cents: 1 } },
      signature,
      secret,
    ),
    null,
  );
  assert.equal(verifyPaymobTransaction(payload, "not-valid", secret), null);
});

test("starts Paymob hosted checkout with a server-priced EGP order", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      {
        intention_order_id: 99,
        client_secret: "test-intention",
      },
      { status: 201 },
    ),
  );
  const payment = await startPaymobPayment(
    {
      integrationId: 9,
      origin: "https://vesper.example",
      secret: "sk_test_fixture",
      publicKey: "egy_pk_test_fixture",
      hmacSecret: "test",
    },
    {
      id: "local-fixture",
      total: 38050,
      name: "Fixture Customer",
      email: "qa@example.test",
      phone: "+201010000000",
      address: "Test address",
      city: "Cairo",
      region: "Cairo",
      country: "EG",
      postal: "",
    },
  );
  const [url, options] = fetchMock.mock.calls[0].arguments as unknown as [
    string,
    RequestInit,
  ];
  assert.equal(url, "https://accept.paymob.com/v1/intention/");
  const body = JSON.parse(String(options.body));
  assert.equal(body.amount, 38050);
  assert.equal(body.currency, "EGP");
  assert.deepEqual(body.payment_methods, [9]);
  assert.equal(body.billing_data.country, "EG");
  assert.equal(
    body.notification_url,
    "https://vesper.example/api/paymob/webhook",
  );
  assert.equal(
    body.redirection_url,
    "https://vesper.example/api/paymob/return",
  );
  assert.equal(payment.paymentOrderId, "99");
  assert.equal(
    payment.paymentUrl,
    "https://accept.paymob.com/unifiedcheckout/?publicKey=egy_pk_test_fixture&clientSecret=test-intention",
  );
});
