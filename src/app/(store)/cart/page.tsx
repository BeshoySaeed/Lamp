import { cartSummary } from "@/lib/commerce";
import { CartView } from "@/components/shopping";
import { Breadcrumbs, PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
export const metadata = seo(
  "Shopping bag",
  "Review your selected lamps.",
  "/cart",
  undefined,
  true,
);
export default async function CartPage() {
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: "Shopping bag" }]} />
      <PageIntro title="Shopping bag" />
      <CartView initial={await cartSummary()} />
    </div>
  );
}
