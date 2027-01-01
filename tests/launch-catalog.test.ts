import assert from "node:assert/strict";
import test from "node:test";
import { missingLaunchChecks } from "../src/lib/product-checklist";

const approved = {
  published: true,
  reviewer: "Fixture reviewer",
  date: "2026-12-31",
  evidence: "Fixture verification record",
  specs: {
    dimensions: "40 × 20 cm",
    weight: "2 kg",
    materials: "Ceramic",
    electrical: "Fixture electrical documentation",
    installation: "Fixture installation instructions",
  },
  checked: [
    "fit",
    "materials",
    "electrical",
    "compatibility",
    "inventory",
    "photography",
    "storefront",
  ],
};

test("launch checks reject draft listings and require photos and preview approval where applicable", () => {
  assert.deepEqual(missingLaunchChecks(approved, true, false), []);
  assert.deepEqual(missingLaunchChecks(approved, false, true), [
    "Room Preview cutout, scale and anchor checked",
    "product photo",
  ]);
  assert.ok(
    missingLaunchChecks(
      { ...approved, published: false },
      true,
      false,
    ).includes("published checklist with review evidence"),
  );
  assert.ok(
    missingLaunchChecks(
      { ...approved, specs: { electrical: "Fixture" } },
      true,
      false,
    ).includes("installation details"),
  );
});
