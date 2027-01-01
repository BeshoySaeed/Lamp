import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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

  const buyerContext = await browser.newContext({ baseURL });
  const buyer = await buyerContext.newPage();
  try {
    await buyer.goto("/shop/forma");
    await buyer
      .locator(".purchase-row")
      .getByRole("button", { name: "Add to bag", exact: true })
      .click();
    await expect(buyer.getByText("Added to shopping bag")).toBeVisible();
    await buyer.goto("/checkout");
    const submit = buyer.getByRole("button", { name: "Place cash on delivery order" });
    const country = buyer.getByRole("combobox", { name: "Country", exact: true });
    const district = buyer.getByRole("combobox", { name: "Delivery city or district" });
    const payment = buyer.getByLabel("Payment method");
    const phone = buyer.getByLabel("Phone", { exact: true });
    const postal = buyer.getByLabel("Postal code (optional)");
    await submit.click();
    for (const [label, error] of [
      ["Full name", /Enter your full name/],
      ["Email", /Enter a valid email address/],
      ["Country", /Choose a delivery country/],
      ["Phone", /Enter a valid phone number/],
      ["Street address", /Enter your street address/],
    ] as const) {
      const field = buyer.getByLabel(label, { exact: true });
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(error);
    }
    await expect(buyer.getByLabel("Full name")).toBeFocused();
    await country.selectOption(countryCode);
    await expect(buyer.getByText("EGP 480", { exact: true })).toBeVisible();
    const region = buyer.getByLabel("State or governorate (optional)");
    await region.evaluate((input) => input.removeAttribute("maxlength"));
    await postal.evaluate((input) => input.removeAttribute("maxlength"));
    await region.fill("A".repeat(81));
    await postal.fill("1".repeat(17));
    await payment.evaluate((input: HTMLSelectElement) => {
      input.add(new Option("Unavailable fixture", "UNAVAILABLE", false, true));
    });
    await submit.click();
    for (const [field, error] of [
      [buyer.getByLabel("City", { exact: true }), /Enter your city/],
      [region, /Use 80 characters or fewer/],
      [postal, /Use 16 characters or fewer/],
      [payment, /Choose a payment method/],
    ] as const) {
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(error);
    }
    await postal.fill("11511");
    await country.selectOption("EG");
    await buyer.getByLabel("Full name").fill("Delivery Customer");
    await buyer.getByLabel("Email").fill(testEmail);
    await phone.fill("999");
    await buyer.getByLabel("Street address").fill("12 Delivery Test Street");
    await submit.click();
    await expect(district).toHaveAccessibleDescription(/Choose a delivery city or district/);
    await district.selectOption({ label: city + ", Cairo" });
    const districtId = await district.inputValue();
    await expect(buyer.getByText("EGP 380.50", { exact: true })).toBeVisible();
    await submit.click();
    await expect(phone).toHaveAccessibleDescription(/Enter a valid Egyptian mobile number/);
    await expect(phone).toBeFocused();
    await expect(phone).toHaveValue("999");
    await expect(buyer.getByLabel("Full name")).toHaveValue("Delivery Customer");
    await expect(buyer.getByLabel("Email")).toHaveValue(testEmail);
    await expect(buyer.getByLabel("Street address")).toHaveValue("12 Delivery Test Street");
    await expect(postal).toHaveValue("11511");
    await expect(country).toHaveValue("EG");
    await expect(district).toHaveValue(districtId);
    await expect(payment).toHaveValue("CASH_ON_DELIVERY");
    await buyer.setViewportSize({ width: 320, height: 844 });
    expect(await buyer.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(320);
    const accessibility = await new AxeBuilder({ page: buyer })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    await phone.fill("01012345678");
    await submit.click();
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
    await row.getByLabel("Tracking reference").fill("VESPER-TRACK-QA");
    await row
      .getByLabel("Carrier tracking link")
      .fill("https://carrier.example.test/qa");
    await row.getByRole("button", { name: "Update", exact: true }).click();
    await expect(row.getByText("Shipped", { exact: true })).toBeVisible();
    await buyer.reload();
    await expect(
      buyer.getByRole("link", { name: "Track shipment" }),
    ).toHaveAttribute("href", "https://carrier.example.test/qa");
    await row.getByLabel("Cash collected").check();
    await row.getByRole("button", { name: "Mark delivered" }).click();
    await page.getByRole("link", { name: "Paid", exact: true }).click();
    await expect(row.getByText("Delivered", { exact: true })).toBeVisible();
    await row.getByText("Record full refund", { exact: true }).click();
    await row.getByLabel("Refund reference").fill("QA-cash-refund");
    await row.getByLabel("Full refund already completed").check();
    await row
      .getByLabel("Return these items and parts to saleable stock")
      .check();
    await row
      .getByRole("button", { name: "Record refund", exact: true })
      .click();
    await expect(row.getByText("Refunded", { exact: true })).toBeVisible();
    await expect(
      row.getByText("Refund reference QA-cash-refund"),
    ).toBeVisible();
    await buyer.reload();
    await expect(
      buyer.getByRole("heading", { name: "Order refunded" }),
    ).toBeVisible();
  } finally {
    await buyerContext.close();
  }
});
