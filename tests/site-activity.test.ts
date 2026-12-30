import assert from "node:assert/strict";
import test from "node:test";
import {
  activityPending,
  beginActivity,
  isSiteRequest,
  subscribeActivity,
  withActivity,
} from "../src/lib/site-activity";

const origin = "http://127.0.0.1:3140";

test("site activity stays pending until all overlapping operations finish", () => {
  const states: boolean[] = [];
  const unsubscribe = subscribeActivity(() => states.push(activityPending()));
  const endFirst = beginActivity();
  const endSecond = beginActivity();
  endFirst();
  endFirst();
  assert.equal(activityPending(), true);
  endSecond();
  assert.equal(activityPending(), false);
  assert.deepEqual(states, [true, false]);
  unsubscribe();
});

test("a failed request releases its activity", async () => {
  await assert.rejects(
    withActivity(async () => {
      throw Error("Request failed");
    }),
    /Request failed/,
  );
  assert.equal(activityPending(), false);
});

test("request matching includes site APIs, actions and navigation and skips prefetch and assets", () => {
  assert.equal(isSiteRequest("/api/cart", undefined, origin), true);
  assert.equal(
    isSiteRequest("/api/analytics", { method: "POST" }, origin),
    false,
  );
  assert.equal(
    isSiteRequest("api/cart", { method: "POST" }, origin, origin + "/"),
    true,
  );
  assert.equal(
    isSiteRequest(
      "/checkout",
      { headers: { "Next-Action": "action" } },
      origin,
    ),
    true,
  );
  assert.equal(
    isSiteRequest(
      new Request(origin + "/account", { headers: { RSC: "1" } }),
      undefined,
      origin,
    ),
    true,
  );
  assert.equal(
    isSiteRequest(
      "/account",
      { headers: { RSC: "1", "Next-Router-Prefetch": "1" } },
      origin,
    ),
    false,
  );
  assert.equal(
    isSiteRequest(
      "/account",
      { headers: { RSC: "1", "Next-Router-Segment-Prefetch": "/account" } },
      origin,
    ),
    false,
  );
  assert.equal(isSiteRequest("/_next/image", undefined, origin), false);
  assert.equal(
    isSiteRequest("https://example.test/api/cart", undefined, origin),
    false,
  );
});
