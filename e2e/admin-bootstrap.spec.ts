import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("first administrator setup creates an admin and closes the route", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(
    !process.env.TEST_LOCAL_SETUP || !email || !password,
    "Requires an empty local test database.",
  );
  await page.goto("/admin/setup");
  await expect(
    page.getByRole("heading", { name: "Set up your administrator" }),
  ).toBeVisible();
  const form = page.locator("form").filter({
    has: page.getByRole("button", { name: "Create administrator" }),
  });
  await form.getByLabel("Name", { exact: true }).fill("Test store owner");
  await form.getByLabel("Email", { exact: true }).fill(email!);
  await form.getByLabel("Password", { exact: true }).fill(password!);
  await form.getByLabel("Confirm password", { exact: true }).fill(password!);
  await form.getByRole("button", { name: "Create administrator" }).click();
  await expect(
    page.getByRole("heading", { name: "Admin dashboard" }),
  ).toBeVisible();
  const response = await page.goto("/admin/setup");
  expect(response?.status()).toBe(404);
});

test("administrator publishes a shared part and shopper sees live pricing and stock", async ({
  page,
  browser,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(!email || !password, "Requires a disposable administrator.");
  await page.goto("/account");
  const signIn = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Sign in", exact: true }),
  });
  await signIn.getByLabel("Email").fill(email!);
  await signIn.getByLabel("Password").fill(password!);
  await signIn.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();
  await page
    .getByRole("navigation", { name: "Admin navigation" })
    .getByRole("link", { name: "Lamp parts" })
    .click();
  await page.getByRole("link", { name: "Add part", exact: true }).click();
  const addShade = page.locator("form").filter({
    has: page.getByRole("button", { name: "Add part", exact: true }),
  });
  const name = "Test shade " + Date.now();
  await addShade
    .getByLabel("Part ID")
    .fill(name.toLowerCase().replaceAll(" ", "-"));
  await addShade.getByLabel("Display name").fill(name);
  await addShade.getByLabel("Price adjustment (EGP)").fill("52.00");
  await addShade.getByLabel("Units in stock").fill("1");
  await addShade.getByRole("button", { name: "Add part" }).click();
  await expect(page.getByRole("status")).toHaveText("Part updated.");

  const shopper = await browser.newPage();
  await shopper.goto(new URL("/studio?lamp=forma", page.url()).href);
  await shopper.getByRole("button", { name, exact: true }).click();
  await expect(shopper.locator(".studio-total")).toContainText("EGP 332");
  await shopper
    .getByRole("button", { name: "Add to bag", exact: true })
    .click();
  await expect(
    shopper.getByRole("status").filter({ hasText: "Added to shopping bag" }),
  ).toBeAttached();
  await shopper.getByLabel("Starting lamp").selectOption("still");
  await shopper.getByRole("button", { name, exact: true }).click();
  await shopper
    .getByRole("button", { name: "Add to bag", exact: true })
    .click();
  await expect(
    shopper.getByRole("alert").filter({ hasText: "unavailable" }),
  ).toContainText("unavailable");
  const another = await browser.newPage();
  await another.goto(new URL("/studio?lamp=still", page.url()).href);
  await another.getByRole("button", { name, exact: true }).click();
  await another
    .getByRole("button", { name: "Add to bag", exact: true })
    .click();
  await expect(
    another.getByRole("status").filter({ hasText: "Added to shopping bag" }),
  ).toBeAttached();

  async function submitOrder(buyer: typeof shopper, email: string) {
    await buyer.goto(new URL("/checkout", page.url()).href);
    await buyer.getByLabel("Full name").fill("Test buyer");
    await buyer.getByLabel("Email", { exact: true }).fill(email);
    await buyer.getByLabel("Street address").fill("12 Test Street");
    await buyer.getByLabel("City").fill("Seattle");
    await buyer.getByLabel("Postal code").fill("98101");
    await buyer.getByRole("button", { name: "Place test order" }).click();
  }
  await submitOrder(shopper, "part-buyer@example.test");
  await expect(
    shopper.getByRole("heading", { name: "Test order confirmed" }),
  ).toBeVisible();
  await another.goto(new URL("/cart", page.url()).href);
  await expect(
    another.getByText("This configuration is unavailable."),
  ).toBeVisible();
  await another.close();

  await page.goto(new URL("/admin/orders", page.url()).href);
  const order = page
    .getByRole("row")
    .filter({ hasText: "part-buyer@example.test" });
  await order.getByLabel("New status").selectOption("CANCELLED");
  await order.getByRole("button", { name: "Update" }).click();
  await expect(order).toContainText("Cancelled");
  await page
    .getByRole("navigation", { name: "Admin navigation" })
    .getByRole("link", { name: "Lamp parts" })
    .click();
  const partRow = page.getByRole("row").filter({ hasText: name });
  await expect(
    partRow.getByRole("cell", { name: "1", exact: true }),
  ).toBeVisible();
  const admin = await shopper.goto(new URL("/admin/parts", page.url()).href);
  expect(admin?.url()).toContain("/account");
  await shopper.close();
});

test("admin navigation is accessible on desktop and mobile", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(!email || !password, "Requires a disposable administrator.");
  await page.goto("/account");
  const form = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Sign in", exact: true }),
  });
  await form.getByLabel("Email").fill(email!);
  await form.getByLabel("Password").fill(password!);
  await form.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();
  const nav = page.getByRole("navigation", { name: "Admin navigation" });
  await expect(nav.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("main")).toHaveCount(1);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to dashboard content" });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await nav.getByRole("link", { name: "Categories & collections" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Categories and collections" }),
  ).toBeVisible();
  await nav.getByRole("link", { name: "Inbox" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Inbox" }),
  ).toBeVisible();
  await nav.getByRole("link", { name: "Overview" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Admin dashboard" }),
  ).toBeVisible();
  if (process.env.ADMIN_QA_SCREENSHOT)
    await page.screenshot({
      path: "../../work/vesper-admin-desktop.png",
      animations: "disabled",
    });

  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.getByRole("button", { name: "Open admin navigation" });
  await expect(trigger).toBeVisible();
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Store admin" });
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("link", { name: "Lamp parts" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Lamp parts" }),
  ).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("link", { name: "Finishes", exact: true }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Soft ivory" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: "Linen dome" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  if (process.env.ADMIN_QA_SCREENSHOT)
    await page.screenshot({
      path: "../../work/vesper-admin-mobile.png",
      animations: "disabled",
    });
});
