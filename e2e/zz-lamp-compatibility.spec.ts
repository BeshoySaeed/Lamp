import { expect, test } from "@playwright/test";

test("admin rules filter both builders and reject incompatible bag requests", async ({
  page,
  browser,
  baseURL,
}) => {
  const email = process.env.ADMIN_QA_EMAIL;
  const password = process.env.ADMIN_QA_PASSWORD;
  test.skip(
    process.env.TEST_COMPATIBILITY !== "1" || !email || !password,
    "Requires a disposable catalog because the test changes a published lamp's rules.",
  );
  const guest = await browser.newContext({ baseURL });
  try {
    const standard = { shade: "dome", stem: "short", finish: "umber" };
    const orbit = { ...standard, shade: "orbit" };
    const add = (config: typeof standard) =>
      guest.request.post("/api/cart", {
        data: {
          operation: "add",
          line: { slug: "forma", config, quantity: 1 },
        },
      });
    expect((await add(orbit)).ok()).toBeTruthy();

    await page.goto("/account");
    const signIn = page.locator("form").filter({
      has: page.getByRole("heading", { name: "Sign in", exact: true }),
    });
    await signIn.getByLabel("Email").fill(email!);
    await signIn.getByLabel("Password").fill(password!);
    await signIn.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("link", { name: "Admin dashboard" }),
    ).toBeVisible();
    const editor = page.locator("#compatibility");
    async function savePair(left: string, right: string) {
      await page.goto("/admin/products?edit=forma#compatibility");
      await editor.getByLabel("Allowed parts").selectOption("selected");
      await editor
        .getByRole("checkbox", { name: "Tapered shade", exact: true })
        .check();
      await editor
        .getByRole("checkbox", { name: "Curved stem", exact: true })
        .check();
      await editor
        .getByRole("button", { name: "Add incompatible pair" })
        .click();
      await editor.locator('select[name="pairLeft"]').selectOption(left);
      await editor.locator('select[name="pairRight"]').selectOption(right);
      await editor
        .getByRole("button", { name: "Save compatibility rules" })
        .click();
    }
    await savePair("dome", "short");
    await expect(
      page
        .getByRole("alert")
        .filter({
          hasText: "The standard build contains an incompatible pair.",
        }),
    ).toBeVisible();
    await savePair("cone", "arc");
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Compatibility rules saved." }),
    ).toBeVisible();

    const shopper = await guest.newPage();
    for (const tool of ["/studio", "/room-preview"]) {
      await shopper.goto(tool + "?lamp=forma");
      await expect(
        shopper.getByRole("button", { name: "Opal globe", exact: true }),
      ).toHaveCount(0);
      const curved = shopper.getByRole("button", {
        name: "Curved stem",
        exact: true,
      });
      await expect(curved).toBeVisible();
      await shopper
        .getByRole("button", { name: "Tapered shade", exact: true })
        .click();
      await expect(curved).toHaveCount(0);
    }
    await shopper.goto(
      "/room-preview?lamp=forma&shade=cone&stem=arc&finish=umber",
    );
    await expect(
      shopper.getByRole("alert").filter({ hasText: "no longer compatible" }),
    ).toBeVisible();
    await expect(
      shopper.getByRole("button", { name: "Add to bag" }),
    ).toHaveCount(0);
    await shopper.getByRole("button", { name: "Use standard build" }).click();
    await expect(
      shopper.getByRole("button", { name: "Add to bag" }),
    ).toBeEnabled();

    const previous = await (await guest.request.get("/api/cart")).json();
    expect(previous.items).toHaveLength(1);
    expect(previous.items[0]).toMatchObject({
      config: orbit,
      available: false,
      quantity: 1,
    });
    expect((await add(orbit)).status()).toBe(409);
    expect(
      (await add({ ...standard, shade: "cone", stem: "arc" })).status(),
    ).toBe(409);
    expect((await add({ ...standard, shade: "cone" })).ok()).toBeTruthy();
    const bag = await (await guest.request.get("/api/cart")).json();
    expect(bag.items).toHaveLength(2);
    expect(bag.items).toContainEqual(
      expect.objectContaining({
        available: true,
        config: { ...standard, shade: "cone" },
      }),
    );
  } finally {
    await guest.close();
  }
});
