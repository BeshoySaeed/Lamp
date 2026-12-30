import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { crumbData, seo } from "@/lib/seo";

const title = "Privacy Policy";
const path = "/privacy";
const description =
  "How Vesper handles account information, Room Preview photos and storefront analytics.";

export const metadata = seo(title, description, path);

export default function PrivacyPage() {
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: title, path }])} />
      <div className="faq-sections">
        <section className="support-section" aria-labelledby="privacy-account">
          <h2 id="privacy-account">Account information</h2>
          <p>
            When you create an account, Vesper stores your name, email address
            and a hashed version of your password. We use this information to
            manage your account and sign-in. A session cookie keeps you signed
            in, and lamps you save while signed in are linked to your account.
          </p>
        </section>
        <section className="support-section" aria-labelledby="privacy-photos">
          <h2 id="privacy-photos">Room Preview photos</h2>
          <p>
            When you select a room photo, your browser opens it and displays it
            behind the lamp preview. Room Preview does not send the photo to
            Vesper’s servers. The selected photo is held for the current preview
            and is released when you leave the page or replace it.
          </p>
        </section>
        <section
          className="support-section"
          aria-labelledby="privacy-analytics"
        >
          <h2 id="privacy-analytics">Storefront analytics</h2>
          <p>
            Vesper uses daily counts to understand how visitors browse lamps,
            search the catalog, use Lamp Studio and Room Preview, and add lamps
            to their bags. We may count eligible search terms that returned no
            results to improve search. The analytics request omits cookies, and
            the counts are stored without account identifiers or room photos.
            Room Preview can report that a photo opened successfully.
          </p>
          <p>
            Storefront analytics respect Global Privacy Control and Do Not Track
            signals when your browser sends them.
          </p>
        </section>
        <section className="support-section" aria-labelledby="privacy-contact">
          <h2 id="privacy-contact">Privacy questions</h2>
          <p>
            Contact the studio with questions about this policy or your account
            information.
          </p>
          <Link href="/contact" className="button dark">
            Contact Vesper
          </Link>
        </section>
      </div>
    </div>
  );
}
