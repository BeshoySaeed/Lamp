import test from "node:test";
import assert from "node:assert/strict";
import { recommend, sampleProducts } from "../src/lib/catalog";
import { configurationQuote, sampleParts, demand } from "../src/lib/part-stock";
import { accountSchema, cartSchema, checkoutSchema } from "../src/lib/schema";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { paymentProvider } from "../src/lib/payment";

test("every original build uses its listed price", () => {
  for (const lamp of sampleProducts)
    assert.equal(
      configurationQuote(lamp, lamp.config, sampleParts).price,
      lamp.price,
    );
});
test("compatibility rules preserve defaults and reject excluded parts and pairs", () => {
  const lamp = sampleProducts[0];
  const restricted = {
    ...lamp,
    compatibility: {
      allowed: { shade: ["cone"], stem: ["arc"], finish: [] },
      excludedPairs: [["cone", "arc"]] as [string, string][],
    },
  };
  for (const config of [
    lamp.config,
    { ...lamp.config, shade: "cone" },
    { ...lamp.config, stem: "arc" },
  ]) {
    assert.equal(
      configurationQuote(restricted, config, sampleParts).valid,
      true,
    );
  }
  for (const config of [
    { ...lamp.config, shade: "orbit" },
    { ...lamp.config, shade: "cone", stem: "arc" },
  ]) {
    const quote = configurationQuote(restricted, config, sampleParts);
    assert.equal(quote.valid, false);
    assert.equal(quote.stock, 0);
  }
  assert.equal(
    configurationQuote(
      lamp,
      { ...lamp.config, shade: "cone", stem: "arc" },
      sampleParts,
    ).valid,
    true,
  );
});
test("modular changes use price differences across different base models", () => {
  const forma = sampleProducts[0],
    still = sampleProducts[1];
  assert.equal(
    configurationQuote(
      forma,
      { ...forma.config, shade: "orbit", stem: "tall" },
      sampleParts,
    ).price,
    35000,
  );
  assert.equal(
    configurationQuote(
      still,
      { shade: "dome", stem: "short", finish: "umber" },
      sampleParts,
    ).price,
    37500,
  );
});
test("room recommendations prioritize purpose and respect stock and budget", () => {
  assert.equal(
    recommend(sampleProducts, "Reading", 50000, "dark")[0].slug,
    "forma",
  );
  assert.equal(
    recommend(sampleProducts, "Dining", 50000, "dark")[0].slug,
    "halo",
  );
  assert.ok(
    recommend(sampleProducts, "Ambient", 30000, "light").every(
      (x) => x.price <= 30000 && x.stock > 0,
    ),
  );
  assert.deepEqual(recommend(sampleProducts, "Reading", 10000, "dark"), []);
});
test("cart validation rejects malformed module IDs, large quantities and excessive rows", () => {
  const line = { slug: "forma", config: sampleProducts[0].config, quantity: 1 };
  assert.ok(cartSchema.safeParse([line]).success);
  assert.equal(
    cartSchema.safeParse([
      { ...line, config: { ...line.config, shade: "bad part" } },
    ]).success,
    false,
  );
  assert.equal(
    cartSchema.safeParse([{ ...line, quantity: 11 }]).success,
    false,
  );
  assert.equal(cartSchema.safeParse(Array(13).fill(line)).success, false);
});
test("checkout validates order IDs and required fields", () => {
  assert.equal(
    checkoutSchema.safeParse({ token: "1", name: "", email: "invalid" })
      .success,
    false,
  );
  assert.equal(
    accountSchema.safeParse({ email: "demo@example.com", password: "short" })
      .success,
    false,
  );
});
test("password verification uses a salted hash", () => {
  const password = "a long sample password";
  const hash = hashPassword(password);
  assert.notEqual(hash, hashPassword(password));
  assert.ok(verifyPassword(password, hash));
  assert.equal(verifyPassword(password + "x", hash), false);
});
test("test provider validates payment input and returns a test reference", () => {
  assert.equal(
    paymentProvider().confirm({
      orderId: "unique",
      amount: 22000,
      currency: "USD",
    }).reference,
    "test_unique",
  );
  assert.throws(() =>
    paymentProvider().confirm({
      orderId: "unique",
      amount: -100,
      currency: "USD",
    }),
  );
});

test("quotes respect active parts, wrong kinds and model customization permissions", () => {
  const forma = sampleProducts[0];
  const choice = { ...forma.config, shade: "orbit" };
  assert.equal(
    configurationQuote({ ...forma, customizable: false }, choice, sampleParts)
      .valid,
    false,
  );
  assert.equal(
    configurationQuote(forma, { ...choice, shade: "short" }, sampleParts).valid,
    false,
  );
  assert.equal(
    configurationQuote(forma, { ...choice, shade: "new-part" }, sampleParts)
      .valid,
    false,
  );
  const parts = sampleParts.map((part) =>
    part.id === "orbit" ? { ...part, stock: 1 } : part,
  );
  assert.equal(configurationQuote(forma, choice, parts).stock, 1);
  const archived = parts.map((part) =>
    part.id === "orbit" ? { ...part, active: false } : part,
  );
  assert.equal(configurationQuote(forma, choice, archived).stock, 0);
});

test("part demand combines units shared by different lamp builds", () => {
  assert.deepEqual(
    demand([
      { quantity: 2, partIds: ["dome", "short"] },
      { quantity: 1, partIds: ["dome", "arc"] },
    ]),
    [
      ["arc", 1],
      ["dome", 3],
      ["short", 2],
    ],
  );
});
