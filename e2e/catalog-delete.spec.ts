import { expect, test } from "@playwright/test";

test("archived lamps and parts require confirmation and stay protected while in use", async ({
  page,
  browser,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(!email || !password, "Requires a disposable administrator.");
  const suffix = Date.now();
  const partId = "delete-shade-" + suffix;
  const partName = "Delete shade " + suffix;
  const lampId = "delete-lamp-" + suffix;
  const lampName = "Delete lamp " + suffix;
  await page.goto("/account");
  const signIn = page.locator("form").filter({
    has: page.getByRole("heading", { name: "Sign in", exact: true }),
  });
  await signIn.getByLabel("Email").fill(email!);
  await signIn.getByLabel("Password").fill(password!);
  await signIn.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Admin dashboard" }).click();

  await page.goto("/admin/parts?new=shade");
  await page.getByLabel("Part ID").fill(partId);
  await page.getByLabel("Display name").fill(partName);
  await page.getByLabel("Units in stock").fill("5");
  await page.getByRole("button", { name: "Add part" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Edit " + partName }),
  ).toBeVisible();

  await page.goto("/admin/products?view=new");
  const editor = page.locator("form").filter({
    has: page.getByRole("button", { name: "Save and publish lamp" }),
  });
  await editor.getByLabel("Name", { exact: true }).fill(lampName);
  await editor.getByLabel("Slug").fill(lampId);
  await editor
    .getByLabel("Summary")
    .fill("Disposable catalog removal test lamp.");
  await editor.getByLabel("Price (EGP)").fill("125.00");
  await editor.getByLabel("Inventory").fill("5");
  await editor.getByLabel("Materials").fill("Linen");
  await editor.getByLabel("Dimensions").fill("25 × 35 cm");
  await editor.getByLabel("Default shade").selectOption(partId);
  await editor.getByRole("button", { name: "Save and publish lamp" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Edit " + lampName }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete permanently", exact: true }),
  ).toHaveCount(0);

  await page
    .getByLabel("Choose photos")
    .setInputFiles("public/images/forma.webp");
  await page.getByRole("button", { name: "Upload photos" }).click();
  const cover = page.getByRole("img", { name: lampName + " photo 1" });
  await expect(cover).toBeVisible();
  const imageURL = new URL((await cover.getAttribute("src"))!, page.url());
  const mediaPath = imageURL.searchParams.get("url") ?? imageURL.pathname;

  const shopper = await browser.newPage();
  await shopper.goto(new URL("/shop/" + lampId, page.url()).href);
  await shopper
    .locator(".purchase-row")
    .getByRole("button", { name: "Add to bag", exact: true })
    .click();
  await expect(
    shopper.getByRole("status").filter({ hasText: "Added to shopping bag" }),
  ).toBeAttached();
  await page.getByRole("button", { name: "Archive product" }).click();
  await page
    .getByRole("link", { name: "Edit " + lampName, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Delete permanently", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("A shopping bag contains this item."),
  ).toBeVisible();

  await page.goto("/admin/parts?edit=" + partId);
  await page.getByRole("button", { name: "Archive part", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Delete permanently", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      "A lamp uses this part in its standard build or compatibility rules, including archived lamps.",
    ),
  ).toBeVisible();

  await shopper.goto(new URL("/cart", page.url()).href);
  await shopper.getByRole("button", { name: /^Remove / }).click();
  await expect(shopper.getByText("Your bag is empty.")).toBeVisible();
  await shopper.close();

  await page.goto("/admin/products?edit=" + lampId);
  await page
    .getByRole("button", { name: "Delete permanently", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit " + lampName }),
  ).toBeVisible();
  expect((await page.request.get(mediaPath)).status()).toBe(200);
  await page
    .getByRole("button", { name: "Delete permanently", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Product permanently deleted." }),
  ).toBeVisible();
  expect((await page.request.get(mediaPath)).status()).toBe(404);

  await page.goto("/admin/parts?edit=" + partId);
  await page
    .getByRole("button", { name: "Delete permanently", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Part permanently deleted." }),
  ).toBeVisible();
  expect((await page.goto("/admin/parts?edit=" + partId))?.status()).toBe(404);
});
