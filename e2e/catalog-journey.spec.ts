import { expect, test } from "@playwright/test";
import {
  journeyDatabase,
  scenario,
  seedJourneyCatalog,
} from "./catalog-journey-fixture";

test.describe("shopper journey across different catalogs", () => {
  test.skip(
    !scenario || !process.env.VESPER_JOURNEY_DB,
    "Requires a fresh disposable journey-test database.",
  );

  test.beforeAll(async () => {
    const db = journeyDatabase();
    try {
      await seedJourneyCatalog(db);
    } finally {
      await db.$disconnect();
    }
  });

  test("empty catalog offers recovery without rendering a build or bag action", async ({
    page,
  }) => {
    test.skip(scenario !== "empty", "Empty catalog only.");
    await page.goto("/shop");
    await expect(page.getByText("0 lamps", { exact: true })).toBeVisible();
    await page.goto("/search?q=lamp");
    await expect(
      page.getByRole("navigation", { name: "Browse instead" }),
    ).toBeVisible();
    await page.goto("/studio");
    await expect(
      page.getByText("No lamps are available to configure."),
    ).toBeVisible();
    await page.goto("/room-preview");
    await expect(
      page.getByRole("link", { name: "Browse lamps" }),
    ).toHaveAttribute("href", "/shop");
    await page.goto("/cart");
    await expect(page.getByText("Your bag is empty.")).toBeVisible();
  });

  test("single standard lamp can be found, recommended above EGP 1,000, previewed and bagged without a photo", async ({
    page,
  }) => {
    test.skip(scenario !== "single", "Single product catalog only.");
    await page.setViewportSize({ width: 390, height: 850 });
    await page.goto("/shop");
    await expect(page.getByText("Compare lamps", { exact: true })).toHaveCount(
      0,
    );
    const search = page.getByRole("button", { name: "Search lighting" });
    await search.click();
    await page.getByRole("searchbox", { name: "Search query" }).fill("atelier");
    await page.getByRole("link", { name: "Atelier Spot Lamp" }).click();
    await expect(
      page.getByRole("heading", { name: "Atelier Spot", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText("Product photos aren’t available yet."),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Customize this lamp" }),
    ).toHaveCount(0);
    await page.getByRole("link", { name: "See it in your room" }).click();
    await page.getByRole("button", { name: "Suggest lamps" }).click();
    await expect(
      page.getByText(/No in-stock lamps fit this price/),
    ).toBeVisible();
    await page.getByLabel("Maximum price").selectOption("any");
    await page.getByRole("button", { name: "Suggest lamps" }).click();
    await expect(
      page.getByRole("button", { name: "Atelier Spot · EGP 1,850" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Edit this build in Studio" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Add to bag", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Added to shopping bag" }),
    ).toBeAttached();
    await page.goto("/cart");
    await expect(page.locator(".bag-line")).toHaveCount(1);
    await expect(page.locator(".bag-line img")).toHaveCount(0);
    await expect(page.locator(".subtotal")).toContainText("EGP 1,850");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
  });

  test("mixed catalog carries a valid paired build to Room Preview, retries a network failure and enforces shared stock", async ({
    page,
  }) => {
    test.skip(scenario !== "mixed", "Mixed catalog only.");
    await page.goto("/search?q=nook+spot");
    await page
      .getByRole("navigation", { name: "Search result type" })
      .getByRole("link", { name: "Lamps" })
      .click();
    await page
      .getByRole("link", { name: "View Nook Spot", exact: true })
      .click();
    await page.getByRole("link", { name: "Customize this lamp" }).click();
    await expect(
      page.getByRole("button", { name: "Tapered shade", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Curved stem", exact: true }),
    ).toHaveCount(0);
    await page.getByText("Compatible combinations", { exact: true }).click();
    await page
      .getByRole("button", { name: /Tapered shade.*Curved stem.*Burnt umber/ })
      .click();
    await expect(page.locator(".studio-total")).toContainText("EGP 470");
    await page
      .getByRole("link", { name: "Preview this build in your room" })
      .click();
    await expect(page).toHaveURL(/shade=cone&stem=arc&finish=umber/);
    await expect(page.locator(".studio-total")).toContainText("EGP 470");
    await page
      .getByLabel("Upload a room photo")
      .setInputFiles("public/images/room.webp");
    await expect(
      page.getByRole("img", { name: "Your room photo" }),
    ).toHaveAttribute("src", /^blob:/);
    await page.getByRole("slider", { name: "Horizontal" }).press("ArrowLeft");
    await page.getByRole("link", { name: "Edit this build in Studio" }).click();
    await page
      .getByRole("button", { name: "Aged bronze", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Preview this build in your room" })
      .click();
    await expect(
      page.getByRole("img", { name: "Your room photo" }),
    ).toHaveAttribute("src", /^blob:/);
    await expect(page.getByRole("slider", { name: "Horizontal" })).toHaveValue(
      "65",
    );
    await expect(page.locator(".studio-total")).toContainText("EGP 495");

    await page.route(
      "**/api/cart",
      async (route) => {
        if (route.request().method() === "POST")
          await route.fulfill({
            status: 503,
            contentType: "text/plain",
            body: "Unavailable",
          });
        else await route.continue();
      },
      { times: 1 },
    );
    await page.getByRole("button", { name: "Add to bag", exact: true }).click();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Your bag could not be updated." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Add to bag", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Added to shopping bag" }),
    ).toBeAttached();
    await page.goto("/shop/task-line");
    await expect(
      page.getByRole("link", { name: "See it in your room" }),
    ).toHaveCount(0);
    await page
      .locator(".purchase-row")
      .getByRole("button", { name: "Add to bag", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "quantity is unavailable" }),
    ).toBeVisible();
    await page.goto("/cart");
    await expect(page.locator(".bag-line")).toHaveCount(1);
    await expect(
      page.getByText("Tapered shade / Curved stem / Aged bronze"),
    ).toBeVisible();
    await expect(page.locator(".subtotal")).toContainText("EGP 495");
  });

  test("a price change and later archive block adds from an already open product page", async ({
    page,
  }) => {
    test.skip(scenario !== "mixed", "Mixed catalog only.");
    const db = journeyDatabase();
    try {
      await page.goto("/shop?category=reading-spots");
      await expect(
        page.getByRole("link", { name: "View Reserved Light" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "View Archived Light" }),
      ).toHaveCount(0);
      await page.getByRole("link", { name: "View Linen Beam" }).click();
      await expect(page.locator(".detail-price")).toHaveText("EGP 320");
      const add = page
        .locator(".purchase-row")
        .getByRole("button", { name: "Add to bag", exact: true });
      await db.product.update({
        where: { slug: "linen-beam" },
        data: { price: 37500 },
      });
      await add.click();
      await expect(
        page.getByRole("alert").filter({ hasText: "The price changed" }),
      ).toBeVisible();
      await db.product.update({
        where: { slug: "linen-beam" },
        data: { active: false },
      });
      await add.click();
      await expect(
        page
          .getByRole("alert")
          .filter({ hasText: "configuration is unavailable" }),
      ).toBeVisible();
      await page.goto("/cart");
      await expect(page.getByText("Your bag is empty.")).toBeVisible();
    } finally {
      await db.product.update({
        where: { slug: "linen-beam" },
        data: { price: 32000, active: true },
      });
      await db.$disconnect();
    }
  });
});
