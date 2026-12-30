import { storeCurrency, type Product } from "./catalog";
import { readProductChecklist } from "./product-checklist";
import { absolute, productTitle } from "./seo";

export function isVerifiedMerchantProduct(checklistInput: unknown) {
  const checklist = readProductChecklist(checklistInput);
  return (
    !!checklist?.published &&
    checklist.checked.includes("photography") &&
    checklist.checked.includes("inventory")
  );
}

const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};
function xml(value: string) {
  return value.replace(/[&<>"']/g, (character) => entities[character]);
}

export function merchantFeed(lamps: Product[]) {
  const items = lamps.map((lamp) =>
    [
      ["id", lamp.slug],
      ["title", productTitle(lamp.name, lamp.category)],
      ["description", lamp.summary],
      ["link", absolute("/shop/" + lamp.slug)],
      ["image_link", absolute(lamp.image)],
      ["availability", lamp.stock > 0 ? "in_stock" : "out_of_stock"],
      ["price", (lamp.price / 100).toFixed(2) + " " + storeCurrency],
      ["brand", "Vesper"],
      ["product_type", lamp.categoryLabel || lamp.category],
    ]
      .map(
        ([key, value]) => "<g:" + key + ">" + xml(value) + "</g:" + key + ">",
      )
      .join(""),
  );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>' +
    '<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0"><channel>' +
    "<title>Vesper Egypt</title><link>" +
    xml(absolute("/shop")) +
    "</link>" +
    "<description>Vesper lamps available for delivery in Egypt</description>" +
    items.map((item) => "<item>" + item + "</item>").join("") +
    "</channel></rss>"
  );
}
