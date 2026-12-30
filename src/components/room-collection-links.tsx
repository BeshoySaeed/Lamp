import { ArrowUpRight } from "lucide-react";
import Link from "@/components/activity-link";
import { getArticles } from "@/lib/store";
import type { RoomSample } from "@/lib/room-samples";

export async function RoomCollectionLinks({ sample }: { sample: RoomSample }) {
  const guides = (await getArticles()).filter(
    (entry) => entry.kind === "guide" && entry.sample === sample,
  );
  return (
    <ul className="collection-resource-links">
      <li>
        <Link href={"/inspiration#" + sample} className="arrow-link">
          See the Inspiration example{" "}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </li>
      {guides.map((guide) => (
        <li key={guide.slug}>
          <Link href={"/journal/" + guide.slug} className="arrow-link">
            {guide.title} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
