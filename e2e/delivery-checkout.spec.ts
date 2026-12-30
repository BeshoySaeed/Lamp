import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("an admin can add countries and city rates and fulfill a cash order", async ({
  page,
  browser,
  baseURL,
}) => {
  const adminEmail = process.env.CHECKOUT_QA_ADMIN_EMAIL;
  const password = process.env.CHECKOUT_QA_ADMIN_PASSWORD;
  test.skip(
    !adminEmail || !password || process.env.TEST_DELIVERY_SANDBOX !== "1",
    "Use a disposable PostgreSQL app running in the delivery sandbox",
  );
  const id = randomUUID().slice(0, 8);
  const city = "Cairo QA " + id;
  const testEmail = "delivery-" + id + "@example.test";
  await page.goto("/account");
  const login = page
    .locator("form")
    .filter({ has: page.getByRole("heading", { name: "Sign in" }) });
  await login.getByLabel("Email").fill(adminEmail!);
  await login.getByLabel("Password").fill(password!);
  await login.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("link", { name: "Admin dashboard" }),
  ).toBeVisible();

  await page.goto("/admin/delivery");
  const egypt = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Egypt", exact: true }) });
  await egypt.getByText("Add a city or district").click();
  const area = egypt.locator("form").filter({
    has: page.getByRole("button", { name: "Add city", exact: true }),
  });
  await area.getByLabel("State or governorate").fill("Cairo");
  await area.getByLabel("City or district").fill(city);
  await area.getByLabel("Delivery fee (EGP)").fill("100.50");
  await area.getByRole("button", { name: "Add city" }).click();
  await expect(page.getByText("Delivery settings saved.")).toBeVisible();

  const settings = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Add a country" }) });
  const otherCountry = "QA country " + id;
  const storedCodes = await page
    .locator('input[name="code"][readonly]')
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
  const countryCode = [..."BCDFGHJKLMNPSTVWYZ"]
    .map((suffix) => "Q" + suffix)
    .find((code) => !storedCodes.includes(code));
  if (!countryCode) throw Error("Use a fresh delivery test database");
  await settings.getByLabel("Country code").fill(countryCode);
  await settings.getByLabel("Country name").fill(otherCountry);
  await settings.getByLabel("Default fee (EGP)").fill("200");
  await settings.getByLabel("Available at checkout").check();
  await settings.getByLabel("Cash on delivery").check();
  await settings.getByRole("button", { name: "Add country" }).click();
  await expect(page.getByRole("heading", { name: otherCountry })).toBeVisible();

  const buyer = await browser.newPage({ baseURL });
  try {
    await buyer.goto("/shop/forma");
    await buyer
      .locator(".purchase-row")
      .getByRole("button", { name: "Add to bag", exact: true })
      .click();
    await expect(buyer.getByText("Added to shopping bag")).toBeVisible();
    await buyer.goto("/checkout");
    await buyer
      .getByRole("combobox", { name: "Country", exact: true })
      .selectOption(countryCode);
    await expect(buyer.getByText("EGP 480", { exact: true })).toBeVisible();
    await buyer
      .getByRole("combobox", { name: "Country", exact: true })
      .selectOption("EG");
    await buyer
      .getByRole("combobox", { name: "Delivery city or district" })
      .selectOption({ label: city + ", Cairo" });
    await expect(buyer.getByText("EGP 380.50", { exact: true })).toBeVisible();
    await buyer.getByLabel("Full name").fill("Delivery Customer");
    await buyer.getByLabel("Email").fill(testEmail);
    await buyer.getByLabel("Phone").fill("01012345678");
    await buyer.getByLabel("Street address").fill("12 Delivery Test Street");
    await buyer
      .getByRole("button", { name: "Place cash on delivery order" })
      .click();
    await expect(
      buyer.getByRole("heading", { name: "Test order confirmed" }),
    ).toBeVisible();
    await expect(buyer.getByText("EGP 380.50", { exact: true })).toBeVisible();

    await page.goto("/admin/orders");
    const row = page.getByRole("row").filter({ hasText: testEmail });
    await expect(
      row.getByText("Cash on delivery", { exact: true }),
    ).toBeVisible();
    await row.getByText("Delivery address").click();
    await expect(row.getByText(city, { exact: true })).toBeVisible();
    await row.getByRole("button", { name: "Update", exact: true }).click();
    await expect(row.getByText("Shipped", { exact: true })).toBeVisible();
    await row.getByLabel("Cash collected").check();
    await row.getByRole("button", { name: "Mark delivered" }).click();
    await page.getByRole("link", { name: "Paid", exact: true }).click();
    await expect(row.getByText("Delivered", { exact: true })).toBeVisible();
  } finally {
    await buyer.close();
  }
});
