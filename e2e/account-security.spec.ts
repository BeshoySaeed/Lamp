import { createHash, randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import pg from "pg";
import { encryptAuthenticator, newAuthenticator } from "../src/lib/admin-mfa";
import { hashPasswordAsync } from "../src/lib/password";

const database = process.env.VESPER_CHECKOUT_TEST_DATABASE;

test("password reset requires a one-use link and revokes existing sessions", async ({
  page,
}) => {
  test.skip(!database, "Requires a disposable checkout database");
  expect(new URL(database!).pathname).toMatch(/^\/vesper_checkout_qa_/);
  const client = new pg.Client({ connectionString: database });
  const email = "account-security-" + randomUUID() + "@example.test";
  const original = "Initial-password-44";
  const replacement = "Changed-password-75";
  const orderId = randomUUID();
  const archivedSlug = "wishlist-fixture-" + randomUUID();
  const token = randomBytes(32).toString("hex");
  const digest = createHash("sha256").update(token).digest("hex");
  await client.connect();
  try {
    await page.goto("/account");
    const registration = page
      .locator("form")
      .filter({ has: page.getByRole("heading", { name: "Create account" }) });
    await registration.getByLabel("Name", { exact: true }).fill("Recovery QA");
    await registration.getByLabel("Email").fill(email);
    await registration.getByLabel("Password").fill(original);
    await registration.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/account");
    await expect(
      page.getByRole("heading", { name: "Welcome, Recovery QA" }),
    ).toBeVisible();
    const fixture = await client.query(
      'INSERT INTO "AccountLink" ("digest", "userId", "purpose", "expiresAt") SELECT $1, id, $2, now() + interval \'10 minutes\' FROM "User" WHERE email=$3',
      [digest, "reset", email],
    );
    expect(fixture.rowCount).toBe(1);
    const link = "/account/security?mode=reset#" + token;
    const submit = async () => {
      await page.goto(link);
      await page.getByLabel("New password", { exact: true }).fill(replacement);
      await page.getByLabel("Confirm new password").fill(replacement);
      await page.getByRole("button", { name: "Save new password" }).click();
    };
    await submit();
    await expect(
      page.getByRole("status").filter({ hasText: "Your password was updated" }),
    ).toBeVisible();
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await submit();
    await expect(
      page.getByRole("status").filter({ hasText: "already used" }),
    ).toBeVisible();
    await page.goto("/account");
    const login = page
      .locator("form")
      .filter({ has: page.getByRole("heading", { name: "Sign in" }) });
    await login.getByLabel("Email").fill(email);
    await login.getByLabel("Password").fill(replacement);
    await login.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/account");
    await expect(
      page.getByRole("heading", { name: "Welcome, Recovery QA" }),
    ).toBeVisible();
    const result = await client.query(
      'SELECT "sessionVersion", "emailVerifiedAt" FROM "User" WHERE email=$1',
      [email],
    );
    expect(result.rows[0].sessionVersion).toBe(1);
    expect(result.rows[0].emailVerifiedAt).toBeTruthy();
    const items = JSON.stringify([
      {
        slug: "forma",
        name: "Forma",
        quantity: 1,
        unit: 32500,
        configuration: "Opal globe / Low column / Burnt umber",
        config: { shade: "orbit", stem: "short", finish: "umber" },
      },
    ]);
    await client.query(
      'INSERT INTO "Order" (id, "userId", email, shipping, items, total, status) SELECT $1, id, email, $2, $3, 32500, $4 FROM "User" WHERE email=$5',
      [orderId, "{}", items, "SHIPPED", email],
    );
    await page.goto("/account");
    await page
      .getByRole("link", {
        name: "View order " + orderId.slice(0, 8).toUpperCase(),
      })
      .click();
    const aftercare = page.getByRole("link", {
      name: "Explore compatible parts for Forma",
    });
    await expect(aftercare).toHaveAttribute(
      "href",
      "/studio?lamp=forma&shade=orbit&stem=short&finish=umber",
    );
    await client.query(
      'INSERT INTO "Product" (slug, name, summary, price, material, dimensions, config, glow, "categorySlug", "collectionSlug", active) SELECT $1, $2, summary, price, material, dimensions, config, glow, "categorySlug", "collectionSlug", false FROM "Product" WHERE slug=$3',
      [archivedSlug, "Saved archived fixture", "forma"],
    );
    await client.query(
      'INSERT INTO "Wishlist" ("userId", "productSlug") SELECT id, $1 FROM "User" WHERE email=$2',
      [archivedSlug, email],
    );
    await page.goto("/wishlist");
    await expect(
      page.getByRole("heading", { name: "Unavailable lamps" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Remove Saved archived fixture" })
      .click();
    await expect(page.getByText("Your wishlist is empty.")).toBeVisible();
  } finally {
    await client.query('DELETE FROM "Order" WHERE id=$1', [orderId]);
    await client.query('DELETE FROM "Wishlist" WHERE "productSlug"=$1', [
      archivedSlug,
    ]);
    await client.query('DELETE FROM "Product" WHERE slug=$1', [archivedSlug]);
    await client.query('DELETE FROM "User" WHERE email=$1', [email]);
    await client.end();
  }
});

test("an enrolled administrator needs a fresh authenticator code", async ({
  page,
}) => {
  test.skip(
    !database || !process.env.ADMIN_MFA_ENCRYPTION_KEY,
    "Requires the disposable MFA fixture",
  );
  expect(new URL(database!).pathname).toMatch(/^\/vesper_checkout_qa_/);
  const client = new pg.Client({ connectionString: database });
  const id = "mfa-qa-" + randomUUID();
  const email = id + "@example.test";
  const password = "Fixture-admin-password-49";
  const authenticator = newAuthenticator(email);
  await client.connect();
  try {
    await client.query(
      'INSERT INTO "User" (id, email, name, "passwordHash", role, "mfaSecret") VALUES ($1, $2, $3, $4, $5, $6)',
      [
        id,
        email,
        "MFA QA",
        await hashPasswordAsync(password),
        "ADMIN",
        encryptAuthenticator(id, authenticator.secret.base32),
      ],
    );
    const login = async (code?: string) => {
      await page.goto("/account");
      const form = page
        .locator("form")
        .filter({ has: page.getByRole("heading", { name: "Sign in" }) });
      await form.getByLabel("Email", { exact: true }).fill(email);
      await form.getByLabel("Password", { exact: true }).fill(password);
      if (code) {
        await form.getByText("Administrator sign-in").click();
        await form.getByLabel("Authenticator code").fill(code);
      }
      await form.getByRole("button", { name: "Sign in" }).click();
    };
    await login();
    await expect(
      page.getByRole("alert").filter({ hasText: "authenticator code" }),
    ).toBeVisible();
    const code = authenticator.generate();
    await login(code);
    await expect(
      page.getByRole("link", { name: "Admin dashboard" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await login(code);
    await expect(
      page.getByRole("alert").filter({ hasText: "authenticator code" }),
    ).toBeVisible();
  } finally {
    await client.query('DELETE FROM "User" WHERE id=$1', [id]);
    await client.end();
  }
});
