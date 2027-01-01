import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { shippingReturnsTopic } from "@/lib/contact-topics";
import { crumbData, seo } from "@/lib/seo";
import { getServicePolicy } from "@/lib/editorial";

const title = "Shipping & Returns";
const path = "/shipping-returns";
const description =
  "Find out how to ask Vesper about delivery to your area, get help with a shipment or request a return.";
const contactPath =
  "/contact?" + new URLSearchParams({ topic: shippingReturnsTopic });

export const metadata = seo(title, description, path);
export const dynamic = "force-dynamic";

export default async function ShippingReturnsPage() {
  const draft = await getServicePolicy();
  const policy = draft?.published ? draft : null;
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: title, path }])} />
      <div className="faq-sections">
        <section className="support-section" aria-labelledby="delivery-heading">
          <h2 id="delivery-heading">Delivery</h2>
          {policy?.delivery && (
            <p className="whitespace-pre-line">{policy.delivery}</p>
          )}
          <p>
            Choose your country and city or district at checkout to confirm
            delivery availability and see the fee before placing your order.
            Contact the studio if your area is missing or you need a delivery
            estimate.
          </p>
          <p>
            If you’re checking on a shipment, include your order number if you
            have it and the email address used for the order.
          </p>
        </section>
        <section className="support-section" aria-labelledby="returns-heading">
          <h2 id="returns-heading">Returns</h2>
          {policy?.returns && (
            <p className="whitespace-pre-line">{policy.returns}</p>
          )}
          <p>
            Contact us before sending a lamp or part back. Include your order
            number, the item you want to return and the reason for the return.
            The studio can confirm which return options apply to your item and
            explain where to send it if a return is arranged.
          </p>
          <p>
            If a lamp arrives damaged or a part is missing, tell us what
            happened and keep the packaging. Photos of the item and packaging
            can help if the studio asks for them.
          </p>
        </section>
        {policy?.warranty && (
          <section
            className="support-section"
            aria-labelledby="warranty-heading"
          >
            <h2 id="warranty-heading">Warranty and aftercare</h2>
            <p className="whitespace-pre-line">{policy.warranty}</p>
          </section>
        )}
        <section className="support-section" aria-labelledby="help-heading">
          <h2 id="help-heading">Need help?</h2>
          <p>
            Send the studio a question about shipping, returns or warranty
            support.
          </p>
          <Link className="button dark" href={contactPath}>
            Contact the studio
          </Link>
        </section>
      </div>
    </div>
  );
}
