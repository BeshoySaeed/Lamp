import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { crumbData, seo } from "@/lib/seo";

const title = "Terms of Use";
const path = "/terms";
const description =
  "These terms cover Vesper accounts, Lamp Studio and Room Preview.";

export const metadata = seo(title, description, path);

export default function TermsPage() {
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: title, path }])} />
      <div className="faq-sections">
        <section className="support-section" aria-labelledby="terms-account">
          <h2 id="terms-account">Accounts</h2>
          <p>
            Use an email address you can access and keep your password private.
            Use only accounts you are authorized to access. If you believe
            someone else has accessed your account, contact Vesper.
          </p>
          <p>
            Read the{" "}
            <Link className="arrow-link" href="/privacy">
              Privacy Policy
            </Link>{" "}
            for details about account information and sign-in.
          </p>
        </section>
        <section className="support-section" aria-labelledby="terms-studio">
          <h2 id="terms-studio">Lamp Studio</h2>
          <p>
            Lamp Studio lets you explore shades, structures and finishes for the
            lamp you select. The available options depend on the starting lamp.
            Part availability and the displayed price can change when you change
            the build or when catalog information is updated.
          </p>
        </section>
        <section className="support-section" aria-labelledby="terms-preview">
          <h2 id="terms-preview">Room Preview</h2>
          <p>
            Use a photo you own or have permission to use. Room Preview shows an
            approximation of how a lamp might look in your space. Use the
            published lamp dimensions and measure your space before deciding on
            placement. Color and brightness can vary with your screen and the
            lighting in the photo.
          </p>
          <p>
            Room Preview opens your photo in your browser. See the{" "}
            <Link className="arrow-link" href="/privacy">
              Privacy Policy
            </Link>{" "}
            for details on photos and analytics.
          </p>
        </section>
        <section className="support-section" aria-labelledby="terms-help">
          <h2 id="terms-help">Questions about these terms?</h2>
          <Link className="button dark" href="/contact">
            Contact Vesper
          </Link>
        </section>
      </div>
    </div>
  );
}
