import Link from "@/components/activity-link";
import { Breadcrumbs, PageIntro, StructuredData } from "@/components/site";
import { crumbData, seo } from "@/lib/seo";

const title = "Frequently asked questions";
const description =
  "Find answers about choosing a Vesper lamp, building a custom combination and finding replacement parts.";
export const metadata = seo(title, description, "/faq");

const sections = [
  {
    id: "lamps",
    title: "Lamps",
    questions: [
      {
        question: "How do I choose a lamp for my space?",
        answer:
          "Start with where you need the light. For reading, look at a table or floor lamp. For a dining table, consider a pendant. For a hallway, check how much space you have for a wall or floor lamp.",
        link: { href: "/collections", label: "Browse by room or use" },
      },
      {
        question: "Where can I compare sizes, finishes and prices?",
        answer:
          "Use the comparison in Shop to see lamps side by side. Open a lamp’s product page for its details and current availability.",
        link: { href: "/shop", label: "Browse and compare lamps in Shop" },
      },
    ],
  },
  {
    id: "custom-builds",
    title: "Custom builds",
    questions: [
      {
        question: "How do I build a custom lamp?",
        answer:
          "Choose a starting lamp, then try the shade, structure and finish options shown for it. Lamp Studio updates the preview and price as you change the build.",
        link: { href: "/studio", label: "Open Lamp Studio" },
      },
      {
        question: "Can I see my custom build in my room?",
        answer:
          "Choose the room preview option in Lamp Studio to carry your current selection into Room Preview. You can use a sample room or add your own photo.",
        link: { href: "/studio", label: "Start a build in Lamp Studio" },
      },
    ],
  },
  {
    id: "replacement-parts",
    title: "Replacement parts",
    questions: [
      {
        question: "How do I ask for a replacement part?",
        answer:
          "Choose Replacement parts on the Contact form. Include your lamp name, the part you need and its finish if you know it. If you ordered a custom build, include the selected parts so the studio can check the match and availability.",
        link: { href: "/contact", label: "Ask about a replacement part" },
      },
      {
        question: "Will a part from another Vesper lamp fit mine?",
        answer:
          "Vesper lamps use a shared system of parts. The options shown in Lamp Studio depend on the starting lamp. For a lamp you already own, send the studio the model and part you want to use so we can check the fit.",
        link: { href: "/contact", label: "Ask the studio about compatibility" },
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <div className="wrap page">
      <Breadcrumbs items={[{ label: "FAQ" }]} />
      <PageIntro title={title} description={description} />
      <StructuredData data={crumbData([{ name: "FAQ", path: "/faq" }])} />
      <nav className="inspiration-nav" aria-label="FAQ topics">
        {sections.map((section) => (
          <a href={"#" + section.id} key={section.id} className="choice">
            {section.title}
          </a>
        ))}
      </nav>
      <div className="faq-sections">
        {sections.map((section) => (
          <section
            id={section.id}
            key={section.id}
            aria-labelledby={section.id + "-heading"}
          >
            <h2 id={section.id + "-heading"}>{section.title}</h2>
            {section.questions.map(({ question, answer, link }) => (
              <details key={question}>
                <summary>{question}</summary>
                <div>
                  <p>{answer}</p>
                  <Link href={link.href} className="arrow-link">
                    {link.label}
                  </Link>
                </div>
              </details>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
