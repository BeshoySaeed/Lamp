import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { accessibilityTopic } from "@/lib/contact-topics";
import { crumbData, seo } from "@/lib/seo";

const title = "Accessibility";
const path = "/accessibility";
const description =
  "Find ways to navigate the Vesper storefront and tell us if something gets in your way.";
const contactPath =
  "/contact?" + new URLSearchParams({ topic: accessibilityTopic });

export const metadata = seo(title, description, path);

export default function AccessibilityPage() {
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: title }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: title, path }])} />
      <div className="faq-sections">
        <section
          className="support-section"
          aria-labelledby="accessibility-navigation"
        >
          <h2 id="accessibility-navigation">Getting around the site</h2>
          <p>
            Press Tab to move to the next link or control, and Shift+Tab to move
            back. At the top of each page, press Tab to reveal the “Skip to
            content” link, then press Enter to jump past the navigation.
          </p>
          <p>
            You can use your browser’s zoom controls to make text and controls
            larger. If you turn on Reduce Motion in your device settings, Vesper
            reduces animations and smooth scrolling.
          </p>
        </section>
        <section
          className="support-section"
          aria-labelledby="accessibility-tools"
        >
          <h2 id="accessibility-tools">Lamp Studio and Room Preview</h2>
          <p>
            In Lamp Studio, the selected shade, structure and finish are shown
            by name. In Room Preview, use the sliders for horizontal position,
            vertical position and size to adjust the lamp. Tab to a slider and
            use the arrow keys to change its value. You can try a sample room
            without adding your own photo.
          </p>
        </section>
        <section
          className="support-section"
          aria-labelledby="accessibility-feedback"
        >
          <h2 id="accessibility-feedback">Report an accessibility issue</h2>
          <p>
            Tell us which page or feature you were using, what you were trying
            to do and what got in the way. If you know your device, browser or
            assistive technology, those details can help us reproduce the issue.
            You can also use this form to ask for help using the site or getting
            product information in another format.
          </p>
          <Link href={contactPath} className="button dark">
            Report an accessibility issue
          </Link>
        </section>
      </div>
    </div>
  );
}
