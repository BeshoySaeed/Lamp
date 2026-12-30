import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("catalog filters, gallery and metadata", async ({ page }) => {
  await page.goto("/shop");
  await page.getByText("Filter and sort", { exact: true }).click();
  await page.getByLabel("Category").selectOption("table");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("1 lamp", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Forma", level: 2 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "View Forma" }).click();
  await expect(
    page.getByRole("heading", { name: "Forma", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Preview illumination" }).click();
  await expect(
    page.getByRole("button", { name: "Preview illumination" }),
  ).toHaveAttribute("aria-pressed", "true");
  const schemas = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => JSON.parse(node.textContent ?? "{}")),
    );
  expect(
    schemas.some(
      (schema) =>
        schema["@type"] === "Product" && schema.offers.price === "280.00",
    ),
  ).toBe(true);
});
test("room photo, recommendation, custom price, bag and checkout", async ({
  page,
}) => {
  await page.goto("/room-preview?lamp=forma");
  const roomImage = page
    .getByRole("region", { name: "Lamp preview" })
    .getByRole("img");
  await expect(roomImage).toHaveAttribute("alt", /\S/);
  await expect(roomImage).toHaveAttribute("fetchpriority", "high");
  await expect(roomImage).toHaveAttribute("src", /\/_next\/image\?/);
  await page
    .locator("input[type=file]")
    .setInputFiles("public/images/room.webp");
  await expect(page.getByText("Replace room photo")).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Your room photo" }),
  ).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Suggest lamps" }).click();
  await expect(
    page.getByRole("button", { name: "Forma · EGP 280", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Opal globe", exact: true }).click();
  await expect(page.locator(".studio-total")).toContainText("EGP 325");
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Added to shopping bag" }),
  ).toBeAttached();
  await page.goto("/cart");
  await expect(
    page.getByText("Opal globe / Low column / Burnt umber"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Increase Forma quantity" }).click();
  await expect(page.locator(".subtotal")).toContainText("EGP 650");
  await page.getByRole("link", { name: "Continue to checkout" }).click();
  await page.getByLabel("Full name").fill("Studio QA");
  await page.getByLabel("Email", { exact: true }).fill("qa@example.test");
  await page.getByLabel("Street address").fill("12 Test Street");
  await page.getByLabel("City").fill("Seattle");
  await page.getByLabel("Postal code").fill("98101");
  await page.getByRole("button", { name: "Place test order" }).click();
  await expect(
    page.getByRole("heading", { name: "Test order confirmed" }),
  ).toBeVisible();
  await expect(page.locator(".subtotal")).toContainText("EGP 650");
  await page.goto("/cart");
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
});
test("homepage is usable on mobile and has no serious automated accessibility violations", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Light, shaped for living.", level: 1 }),
  ).toBeVisible();
  for (const [name, initial] of [
    ["Lamp light", true],
    ["Evening light", false],
  ] as const) {
    const toggle = page.getByRole("button", { name, exact: true });
    await expect(toggle).toHaveAttribute("aria-pressed", String(initial));
    await toggle.focus();
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", String(!initial));
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 390, height: 844 });
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations.filter((x) =>
      ["serious", "critical"].includes(x.impact ?? ""),
    ),
  ).toEqual([]);
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("homepage introduces all five lamps and links to the shop and both tools", async ({
  page,
}) => {
  await page.goto("/");
  const paths = page.getByRole("navigation", { name: "Explore the lamps" });
  for (const [name, href] of [
    ["Shop lamps", "/shop"],
    ["Lamp Studio", "/studio"],
    ["Room Preview", "/room-preview"],
  ] as const) {
    await expect(paths.getByRole("link", { name })).toHaveAttribute(
      "href",
      href,
    );
  }
  const collection = page.locator("#collection");
  for (const slug of ["forma", "still", "halo", "trace", "axis"]) {
    await expect(
      collection.getByRole("link", { name: new RegExp("^" + slug + "$", "i") }),
    ).toHaveAttribute("href", "/shop/" + slug);
  }
  const examples = page.getByRole("link", { name: /^Forma with / });
  await expect(examples).toHaveCount(2);
  const first = new URL(
    (await examples.first().getAttribute("href"))!,
    page.url(),
  );
  const second = new URL(
    (await examples.last().getAttribute("href"))!,
    page.url(),
  );
  expect(first.searchParams.get("shade")).not.toBe(
    second.searchParams.get("shade"),
  );
  for (const key of ["lamp", "stem", "finish"]) {
    expect(first.searchParams.get(key)).toBe(second.searchParams.get(key));
  }
  await examples.last().click();
  await expect(
    page.getByRole("heading", { name: "Lamp Studio", level: 1 }),
  ).toBeVisible();
  await expect(page).toHaveURL(second.href);
  await page.goBack();
  await paths.getByRole("link", { name: "Room Preview" }).click();
  await expect(
    page.getByRole("heading", { name: "Room preview", level: 1 }),
  ).toBeVisible();
});

test("account and admin enforce sign-in", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/account/);
  await expect(
    page.getByRole("heading", { name: "Your account" }),
  ).toBeVisible();
});
test("database customer can register, save a lamp, and is denied admin access", async ({
  page,
}) => {
  test.skip(
    process.env.TEST_DATABASE !== "1",
    "Requires the seeded database server.",
  );
  await page.goto("/account");
  const section = page
    .locator("form")
    .filter({ has: page.getByRole("heading", { name: "Create account" }) });
  await section.getByLabel("Name", { exact: true }).fill("Vesper QA");
  await section
    .getByLabel("Email")
    .fill("customer-" + Date.now() + "@example.test");
  await section.getByLabel("Password").fill("a-long-customer-password");
  await section.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Customer account" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Vesper QA" }),
  ).toBeVisible();
  await page.goto("/shop/forma");
  await page.getByRole("button", { name: "Save to wishlist" }).click();
  await expect(
    page.getByRole("button", { name: "Remove from wishlist" }),
  ).toBeVisible();
  await page.goto("/wishlist");
  await expect(page.getByRole("link", { name: "View Forma" })).toBeVisible();
  const admin = await page.goto("/admin");
  expect(admin?.status()).toBe(404);
  expect((await page.goto("/admin/parts"))?.status()).toBe(404);
});

test("administrator can publish a lamp, update inventory and archive it", async ({
  page,
}) => {
  test.skip(
    !process.env.ADMIN_QA_EMAIL || !process.env.ADMIN_QA_PASSWORD,
    "Requires a disposable seeded administrator.",
  );
  await page.goto("/account");
  const login = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Sign in", exact: true }),
  });
  await login.getByLabel("Email").fill(process.env.ADMIN_QA_EMAIL!);
  await login.getByLabel("Password").fill(process.env.ADMIN_QA_PASSWORD!);
  await login.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Admin dashboard" }),
  ).toBeVisible();
  const suffix = Date.now().toString();
  const slug = "qa-lamp-" + suffix;
  const label = "QA Lamp " + suffix;
  await page.getByRole("link", { name: "Add product", exact: true }).click();
  const add = page.locator("form").filter({
    has: page.getByRole("button", { name: "Save and publish lamp" }),
  });
  await add.getByLabel("Slug").fill(slug);
  await add.getByLabel("Name", { exact: true }).fill(label);
  await add
    .getByLabel("Summary")
    .fill("Sample lamp for administration verification.");
  await add.getByLabel("Price (EGP)").fill("125.00");
  await add.getByLabel("Inventory").fill("3");
  await add.getByLabel("Materials").fill("Linen and clay");
  await add.getByLabel("Dimensions").fill("20 × 20 × 38 cm");
  await add.getByRole("button", { name: "Save and publish lamp" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit " + label }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Product saved.");
  const listing = "/shop/" + slug;
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain(
    listing + "</loc>",
  );
  await page.getByLabel("Quick stock update").fill("0");
  await page.getByRole("button", { name: "Update inventory" }).click();
  await expect(page.getByRole("status")).toHaveText("Inventory updated.");
  const product = await page.goto(listing);
  await expect(
    page.getByText("Sold out", { exact: true }).first(),
  ).toBeVisible();
  expect(await product?.text()).toContain("https://schema.org/OutOfStock");
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain(
    listing + "</loc>",
  );
  await page.goto("/admin/products?edit=" + slug);
  await page.getByRole("button", { name: "Archive product" }).click();
  await expect(page.getByRole("row").filter({ hasText: label })).toContainText(
    "Archived",
  );
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain(
    listing + "</loc>",
  );
  await page.goto(listing);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
