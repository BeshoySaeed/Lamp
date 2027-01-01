import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";

const adminEmail = process.env.CHECKOUT_QA_ADMIN_EMAIL;
const adminPassword = process.env.CHECKOUT_QA_ADMIN_PASSWORD;

async function fillShipping(page: Page, email: string) {
  await page.getByLabel("Full name").fill("Lighting Customer");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Street address").fill("12 Test Street");
  await page.getByLabel("City").fill("Seattle");
  await page.getByLabel("Postal code").fill("98101");
}

function aggregateRating(page: Page) {
  return page
    .locator('script[type="application/ld+json"]')
    .evaluateAll(
      (nodes) =>
        nodes
          .map((node) => JSON.parse(node.textContent ?? "{}"))
          .find((data) => data["@type"] === "Product")?.aggregateRating ?? null,
    );
}

test("checkout catches changed bags and reviews require fulfillment and moderation", async ({
  page,
  browser,
}) => {
  test.skip(
    !adminEmail || !adminPassword,
    "Requires a disposable seeded PostgreSQL app and QA administrator",
  );
  const email = `checkout-${randomUUID()}@example.test`;
  const productPath = "/shop/forma";
  const reviewBody =
    "The glow is comfortable for reading beside the sofa. QA " +
    email.slice(9, 17);
  const admin = await browser.newPage();
  const guest = await browser.newPage();
  try {
    await page.goto("/account");
    const signup = page
      .locator("form")
      .filter({ has: page.getByRole("heading", { name: "Create account" }) });
    await signup.getByLabel("Name", { exact: true }).fill("Lighting Customer");
    await signup.getByLabel("Email").fill(email);
    await signup.getByLabel("Password").fill("DisposableLighting-481!");
    await signup.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto(productPath);
    await expect(
      page.getByText("You can review this lamp after an order for it ships."),
    ).toBeVisible();
    await page
      .locator(".purchase-row")
      .getByRole("button", { name: "Add to bag", exact: true })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Added to shopping bag" }),
    ).toBeAttached();
    await page.goto("/checkout");
    const checkout = page.getByRole("button", { name: "Place test order" });
    for (const [label, value] of [
      ["Full name", "A"],
      ["Email", "bad-email"],
      ["Street address", "10"],
      ["City", "X"],
      ["Postal code", "1"],
    ] as const) {
      await page.getByLabel(label, { exact: true }).fill(value);
    }
    await checkout.click();
    for (const [label, error] of [
      ["Full name", /Enter your full name/],
      ["Email", /Enter a valid email address/],
      ["Street address", /Enter your street address/],
      ["City", /Enter your city/],
      ["Postal code", /Enter a postal code/],
    ] as const) {
      const field = page.getByLabel(label, { exact: true });
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(error);
    }
    await expect(page.getByLabel("Full name")).toBeFocused();
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("bad-email");
    const bag = await page.context().newPage();
    await bag.goto("/cart");
    await bag.getByRole("button", { name: "Increase Forma quantity" }).click();
    await expect(bag.locator(".subtotal")).toContainText("EGP 560");
    await bag.close();
    await fillShipping(page, email);
    await checkout.click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Your bag or its prices changed" }),
    ).toBeVisible();
    await expect(page.getByLabel("Street address")).toHaveValue("12 Test Street");
    const discount = page.getByLabel("Discount code");
    await discount.fill("INVALID-CHECKOUT-CODE");
    await checkout.click();
    await expect(discount).toHaveAccessibleDescription(/invalid or expired/);
    await expect(discount).toBeFocused();
    await expect(discount).toHaveValue("INVALID-CHECKOUT-CODE");
    await expect(page.getByLabel("Full name")).toHaveValue("Lighting Customer");
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email);
    await expect(page.getByLabel("City")).toHaveValue("Seattle");
    await expect(page.getByLabel("Postal code")).toHaveValue("98101");
    await discount.clear();
    await checkout.click();
    await expect(
      page.getByRole("heading", { name: "Test order confirmed" }),
    ).toBeVisible();
    await expect(page.locator(".subtotal")).toContainText("EGP 560");
    await expect(page.getByText("Forma × 2")).toBeVisible();
    await page.goto(productPath);
    await expect(
      page.getByRole("button", { name: "Submit review" }),
    ).toHaveCount(0);
    await page.goto("/admin/reviews");
    await expect(
      page.getByRole("heading", { name: "Reviews", exact: true }),
    ).toHaveCount(0);

    await admin.goto("/account");
    const login = admin
      .locator("form")
      .filter({ has: admin.getByRole("heading", { name: "Sign in" }) });
    await login.getByLabel("Email").fill(adminEmail!);
    await login.getByLabel("Password").fill(adminPassword!);
    await login.getByRole("button", { name: "Sign in" }).click();
    await expect(
      admin.getByRole("link", { name: "Admin dashboard" }),
    ).toBeVisible();
    await admin.goto("/admin/orders");
    const order = admin.getByRole("row").filter({ hasText: email });
    await order.getByLabel("New status").selectOption("SHIPPED");
    await order.getByRole("button", { name: "Update" }).click();
    await expect(order.getByText("Shipped", { exact: true })).toBeVisible();

    await page.goto("/account");
    await page.getByRole("link", { name: "Review Forma" }).click();
    await page.getByLabel("Rating").selectOption("5");
    await page.getByLabel("Your review").fill(reviewBody);
    await page.getByRole("button", { name: "Submit review" }).click();
    await expect(
      page.getByText("Thanks. Your review has been submitted for moderation."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Submit review" }),
    ).toHaveCount(0);
    await guest.goto(productPath);
    await expect(guest.getByText(reviewBody)).toHaveCount(0);
    await admin.goto("/admin/reviews");
    const review = admin.getByRole("listitem").filter({ hasText: reviewBody });
    await review.getByRole("button", { name: "Publish review" }).click();
    await expect(
      admin.getByText("Review published.", { exact: true }),
    ).toBeVisible();
    await guest.reload();
    await expect(guest.getByText(reviewBody)).toBeVisible();
    await expect
      .poll(() => aggregateRating(guest))
      .toMatchObject({ ratingValue: 5, reviewCount: 1 });
    await admin.getByRole("link", { name: "Published", exact: true }).click();
    await review.getByRole("button", { name: "Hide review" }).click();
    await expect(
      admin.getByText("Review hidden.", { exact: true }),
    ).toBeVisible();
    await guest.reload();
    await expect(guest.getByText(reviewBody)).toHaveCount(0);
    await expect.poll(() => aggregateRating(guest)).toBeNull();
  } finally {
    await Promise.all([admin.close(), guest.close()]);
  }
});
