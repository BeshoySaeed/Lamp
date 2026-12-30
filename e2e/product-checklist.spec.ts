import { expect, test } from "@playwright/test";

test("keeps checklist drafts and evidence private and shows approved specs", async ({
  page,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(!email || !password, "Requires a disposable administrator.");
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

  await page.goto("/admin/products?edit=forma#checklist");
  await page
    .getByLabel("Measured dimensions (include units)")
    .fill("QA measured 27 × 31 × 38 cm");
  await page
    .getByLabel("Electrical ratings")
    .fill("QA private unchecked electrical draft");
  await page.getByLabel("Measurements and fit checked").check();
  await page
    .getByLabel("Reviewer", { exact: true })
    .fill("QA catalog reviewer");
  await page.getByLabel("Review date").fill("2026-12-29");
  await page
    .getByLabel("Evidence references and revisions")
    .fill("QA internal inspected lamp worksheet");
  await page.getByRole("button", { name: "Save checklist" }).click();
  await expect(page.getByText("Catalog checklist saved.")).toBeVisible();
  await page.goto("/shop/forma");
  await expect(
    page.getByText("Verified specifications are pending."),
  ).toBeVisible();
  await expect(page.getByText("QA measured 27 × 31 × 38 cm")).toHaveCount(0);
  await page.goto("/shop");
  await page.getByText("Compare lamps", { exact: true }).click();
  await expect(page.getByRole("table")).toContainText(
    "Unverified catalog dimensions",
  );
  await expect(page.getByText("QA measured 27 × 31 × 38 cm")).toHaveCount(0);

  await page.goto("/admin/products?edit=forma#checklist");
  await expect(
    page.getByLabel("Measured dimensions (include units)"),
  ).toHaveValue("QA measured 27 × 31 × 38 cm");
  await page
    .getByLabel("Show checked specifications on the product page")
    .check();
  await page.getByRole("button", { name: "Save checklist" }).click();
  await expect(page.getByText("Catalog checklist saved.")).toBeVisible();
  const product = await page.goto("/shop/forma");
  await expect(page.getByText("QA measured 27 × 31 × 38 cm")).toBeVisible();
  expect(await product?.text()).not.toMatch(
    /QA private unchecked|QA internal inspected|QA catalog reviewer/,
  );
  await page.goto("/shop");
  await page.getByText("Compare lamps", { exact: true }).click();
  await expect(
    page.getByRole("table").getByText("QA measured 27 × 31 × 38 cm"),
  ).toBeVisible();

  await page.goto("/admin/parts?edit=dome#verification");
  await page.getByLabel("Checked models").fill("Forma and Still");
  await page
    .getByLabel("Pairing restrictions")
    .fill("QA private fit worksheet");
  await page.getByRole("button", { name: "Save part verification" }).click();
  await expect(page.getByText("Part verification saved.")).toBeVisible();
  await expect(page.getByLabel("Checked models")).toHaveValue(
    "Forma and Still",
  );
  const studio = await page.goto("/studio?lamp=forma");
  expect(await studio?.text()).not.toContain("QA private fit worksheet");
});
