import { expect, test } from "@playwright/test";

test("admin publishes flexible specs and shoppers compare a lamp without media", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(
    process.env.TEST_ADAPTIVE_CATALOG !== "1" || !email || !password,
    "Requires a disposable catalog and administrator.",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");
  const login = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Sign in", exact: true }),
  });
  await login.getByLabel("Email").fill(email!);
  await login.getByLabel("Password").fill(password!);
  await login.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("link", { name: "Admin dashboard" }),
  ).toBeVisible();
  await page.goto("/admin/products?view=new");
  const form = page.locator("form").filter({
    has: page.getByRole("button", { name: "Save and publish lamp" }),
  });
  const slug = "qa-adaptive-" + Date.now();
  await form.getByLabel("Name", { exact: true }).fill("QA Compact");
  await form.getByLabel("Slug").fill(slug);
  await form
    .getByLabel("Summary")
    .fill("A lamp with its own verified specification format.");
  await form.getByLabel("Price (EGP)").fill("129.00");
  await form.getByLabel("Inventory").fill("3");
  await form.getByLabel("Enable interactive previews").uncheck();
  await form.getByRole("button", { name: "Save and publish lamp" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit QA Compact" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Add specification" }).click();
  await page.getByLabel("Specification 1 label").fill("Cord length");
  await page.getByLabel("Specification 1 value").fill("2.4 m");
  await page.getByLabel("Include specification 1 in comparison").check();
  await page.getByRole("button", { name: "Add specification" }).click();
  await page.getByLabel("Specification 2 label").fill("Switch location");
  await page.getByLabel("Specification 2 value").fill("On the base");
  await page.getByLabel("Additional specifications checked").check();
  await page.getByLabel("Reviewer", { exact: true }).fill("QA reviewer");
  await page.getByLabel("Review date").fill("2026-12-29");
  await page
    .getByLabel("Evidence references and revisions")
    .fill("Internal QA evidence");
  await page
    .getByLabel("Show checked specifications on the product page")
    .check();
  await page.getByRole("button", { name: "Save checklist" }).click();
  await expect(page.getByText("Catalog checklist saved.")).toBeVisible();

  const response = await page.goto("/shop/" + slug);
  await expect(
    page.getByText("Product photos aren’t available yet."),
  ).toBeVisible();
  await expect(page.locator(".product-gallery")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "See it in your room" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Customize this lamp" }),
  ).toBeVisible();
  await expect(page.getByText("2.4 m", { exact: true })).toBeVisible();
  await expect(page.getByText("On the base", { exact: true })).toBeVisible();
  expect(await response?.text()).not.toContain("Internal QA evidence");
  const json = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((items) =>
      items
        .map((item) => JSON.parse(item.textContent ?? "{}"))
        .find((item) => item["@type"] === "Product"),
    );
  expect(json.image).toBeUndefined();

  await page.goto("/studio?lamp=" + slug);
  await expect(
    page.getByText("Interactive preview isn’t available for this lamp."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Add to bag" })).toBeEnabled();
  await page.goto("/room-preview?lamp=" + slug);
  await expect(
    page.getByText("Room Preview isn’t available for QA Compact."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View lamp details" }),
  ).toHaveAttribute("href", "/shop/" + slug);

  await page.goto("/shop");
  await page.getByText("Compare lamps", { exact: true }).click();
  await page.getByText("Choose lamps to compare", { exact: true }).click();
  const slots = page.locator(".comparison-slots select");
  // Free the lamp's slot first if alphabetical ordering included it in the first five.
  const current = await slots.evaluateAll((items) =>
    items.map((item) => (item as HTMLSelectElement).value),
  );
  const previous = current.indexOf(slug);
  if (previous > 0) await slots.nth(previous).selectOption("");
  await slots.first().selectOption(slug);
  const table = page.getByRole("table", {
    name: "Compare Vesper lamps side by side",
  });
  await expect(
    table.getByRole("columnheader", { name: /QA Compact/ }),
  ).toBeVisible();
  await expect(
    table.getByRole("columnheader", { name: /QA Compact/ }),
  ).toContainText("Photo unavailable");
  const cord = table
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { name: "Cord length" }) });
  await expect(cord.getByText("2.4 m", { exact: true })).toBeVisible();
  await expect(cord.getByText("Not listed").first()).toBeVisible();
  await expect(
    table.getByRole("rowheader", { name: "Switch location" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  await page.goto("/admin/products?edit=" + slug + "#photos");
  await page
    .getByLabel("Choose photos")
    .setInputFiles("public/images/detail.webp");
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(page.getByText("1 photo uploaded.")).toBeVisible();
  await page.goto("/shop/" + slug);
  await expect(page.locator(".product-gallery img")).toBeVisible();
  await expect(page.getByText("Preview light settings")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "See it in your room" }),
  ).toHaveCount(0);
});
