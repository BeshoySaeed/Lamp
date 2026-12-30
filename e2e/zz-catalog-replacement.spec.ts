import { expect, test } from "@playwright/test";

test("admin replaces the demo range and controls where the new lamp appears", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(
    process.env.TEST_CATALOG_REPLACEMENT !== "1" || !email || !password,
    "Requires a disposable catalog database. This test archives the demo range.",
  );
  test.setTimeout(90_000);

  await page.goto("/account");
  const signIn = page
    .locator("form")
    .filter({
      has: page.getByRole("heading", { name: "Sign in", exact: true }),
    });
  await signIn.getByLabel("Email").fill(email!);
  await signIn.getByLabel("Password").fill(password!);
  await signIn.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();
  await page.goto("/admin/collections");
  const newCategory = page.locator("details").filter({
    has: page.locator("summary").getByText("Add category", { exact: true }),
  });
  await newCategory.locator("summary").click();
  const category = newCategory.locator("form");
  await category.getByLabel("Name").fill("Reading spotlights");
  await category.getByLabel("Slug").fill("reading-spotlights");
  await category
    .getByLabel("Description")
    .fill("Directional lamps for a book or work surface.");
  await category.getByRole("button", { name: "Save category" }).click();

  const slug = "qa-lumen-" + Date.now();
  const name = "QA Lumen";
  await page.goto("/admin/products?view=new");
  const details = page
    .locator("form")
    .filter({
      has: page.getByRole("button", { name: "Save and publish lamp" }),
    });
  await details.getByLabel("Name", { exact: true }).fill(name);
  await details.getByLabel("Slug").fill(slug);
  await details
    .getByLabel("Summary")
    .fill("A replacement catalog spotlight for reading.");
  await details
    .locator('select[name="categorySlug"]')
    .selectOption("reading-spotlights");
  await details.getByLabel("Price (EGP)").fill("125.00");
  await details.getByLabel("Inventory").fill("7");
  await details.getByLabel("Materials").fill("Metal and cotton");
  await details.getByLabel("Dimensions").fill("20 × 30 × 40 cm");
  await details.getByRole("button", { name: "Save and publish lamp" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit " + name }),
  ).toBeVisible();

  await page
    .getByLabel("Choose photos")
    .setInputFiles("public/images/detail.webp");
  await page.getByRole("button", { name: "Upload photos" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "1 photo uploaded." }),
  ).toBeVisible();
  const placement = page.locator("#merchandising");
  await placement.getByLabel("Homepage position").fill("1");
  await placement
    .getByLabel("Homepage caption")
    .fill("A spotlight to keep the page in view.");
  await placement.getByText("Reading corner", { exact: true }).click();
  const room = placement
    .locator("details")
    .filter({ hasText: "Reading corner" });
  await room.getByLabel("Show in reading corner").check();
  await room
    .getByLabel("Placement advice")
    .fill("Set the spotlight beside the armchair.");
  await room.getByLabel("Horizontal position (%)").fill("58");
  await room.getByLabel("Preview size (%)").fill("31");
  await placement
    .getByRole("button", { name: "Save storefront placement" })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Storefront placement saved." }),
  ).toBeVisible();

  for (const demoSlug of ["forma", "still", "halo", "trace", "axis"]) {
    await page.goto("/admin/products?edit=" + demoSlug);
    await page.getByRole("button", { name: "Archive product" }).click();
    await expect(page.getByRole("status")).toHaveText("Product archived.");
  }

  await page.goto("/");
  await expect(page.locator(".hero-image")).toHaveAttribute("alt", /QA Lumen/);
  await expect(page.locator("#collection .home-lamp")).toHaveCount(1);
  await expect(
    page.getByText("A spotlight to keep the page in view."),
  ).toBeVisible();
  await expect(
    page.locator("#collection").getByText("Reading spotlights"),
  ).toBeVisible();
  await page.goto("/inspiration#reading");
  await expect(
    page.getByText("Set the spotlight beside the armchair."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "View Forma", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Room Preview for " + name }).click();
  await expect(
    page.getByRole("combobox", { name: "Starting lamp" }),
  ).toHaveValue(slug);
  await expect(page.getByRole("slider", { name: "Horizontal" })).toHaveValue(
    "58",
  );
  await expect(page.getByRole("slider", { name: "Size" })).toHaveValue("31");
  await page.goto("/studio?lamp=forma");
  await expect(
    page.getByRole("combobox", { name: "Starting lamp" }),
  ).toHaveValue(slug);
  await page.goto("/collections/room/reading");
  await expect(
    page.getByRole("link", { name: "View " + name }),
  ).toHaveAttribute("href", "/shop/" + slug);
  await page.goto("/journal/lighting-a-reading-corner");
  await expect(
    page.getByRole("link", { name: "View " + name }),
  ).toHaveAttribute("href", "/shop/" + slug);
  expect((await page.request.get("/shop/forma")).status()).toBe(404);
  const search = await (await page.request.get("/api/search?q=lumen")).json();
  expect(search).toContainEqual({
    label: name,
    kind: "Lamp",
    href: "/shop/" + slug,
  });
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/shop/" + slug + "</loc>");
  expect(sitemap).not.toContain("/shop/forma</loc>");
  expect(sitemap).not.toContain("/collections/room/dining</loc>");
});
