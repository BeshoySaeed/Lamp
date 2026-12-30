import Link from "@/components/activity-link";
import { moderateReview } from "@/app/admin/review-actions";
import { requireAdmin } from "@/lib/admin";
import {
  AdminTitle,
  Badge,
  Feedback,
  Panel,
  adminDate,
  adminMeta,
} from "@/components/admin/ui";

export const metadata = adminMeta("Reviews");
const pageSize = 25;

export default async function ReviewsAdmin({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; status?: string; page?: string }>;
}) {
  const db = await requireAdmin();
  const query = await searchParams;
  const published = query.view === "published";
  const view = published ? "published" : "unpublished";
  const count = await db.review.count({ where: { published } });
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const page = Math.min(
    pages,
    Math.max(1, Number.parseInt(query.page ?? "", 10) || 1),
  );
  const reviews = await db.review.findMany({
    where: { published },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: {
      user: { select: { name: true } },
      product: { select: { name: true, active: true } },
    },
  });
  const message =
    query.status === "published"
      ? "Review published."
      : query.status === "hidden"
        ? "Review hidden."
        : query.status === "error"
          ? "The review could not be updated. It may have already changed."
          : undefined;
  return (
    <>
      <AdminTitle
        title="Reviews"
        description="Moderate customer reviews before they appear on product pages."
      />
      <Feedback message={message} error={query.status === "error"} />
      <nav className="actions" aria-label="Review visibility">
        <Link
          className="button outline"
          href="/admin/reviews"
          aria-current={published ? undefined : "page"}
        >
          Unpublished
        </Link>
        <Link
          className="button outline"
          href="/admin/reviews?view=published"
          aria-current={published ? "page" : undefined}
        >
          Published
        </Link>
      </nav>
      <Panel
        title={published ? "Published reviews" : "Unpublished reviews"}
        caption="Check the review and product details before publishing."
      >
        {reviews.length ? (
          <ul className="ops-inbox">
            {reviews.map((review) => (
              <li key={review.id}>
                <div>
                  <strong>
                    {review.product.active ? (
                      <Link href={"/shop/" + review.productSlug + "#reviews"}>
                        {review.product.name}
                      </Link>
                    ) : (
                      review.product.name
                    )}
                  </strong>
                  <time dateTime={review.createdAt.toISOString()}>
                    {adminDate.format(review.createdAt)}
                  </time>
                </div>
                <p>
                  {review.user.name} · {review.rating} out of 5{" "}
                  {!review.product.active && <Badge>Archived lamp</Badge>}
                </p>
                <p>{review.body}</p>
                <form action={moderateReview}>
                  <input type="hidden" name="id" value={review.id} />
                  <input
                    type="hidden"
                    name="action"
                    value={published ? "hide" : "publish"}
                  />
                  <button type="submit" className="ops-button">
                    {published ? "Hide review" : "Publish review"}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ops-empty">No {view} reviews.</p>
        )}
        {pages > 1 && (
          <nav className="actions" aria-label="Review pages">
            {page > 1 && (
              <Link href={`?view=${view}&page=${page - 1}`}>Previous</Link>
            )}
            <span>
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link href={`?view=${view}&page=${page + 1}`}>Next</Link>
            )}
          </nav>
        )}
      </Panel>
    </>
  );
}
