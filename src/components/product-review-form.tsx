import Link from "@/components/activity-link";
import { submitReview } from "@/app/review-actions";
import { db } from "@/lib/db";
import { hasShippedLamp } from "@/lib/review-eligibility";

const messages: Record<string, string> = {
  submitted: "Thanks. Your review has been submitted for moderation.",
  duplicate: "You’ve already submitted a review for this lamp.",
  invalid:
    "Choose a rating and write a review between 10 and 1,500 characters.",
  ineligible:
    "Only customers with a shipped order for this lamp can review it.",
  limited: "Please wait before trying to submit another review.",
};

export async function ProductReviewForm({
  slug,
  userId,
  status,
}: {
  slug: string;
  userId?: string;
  status?: string;
}) {
  if (!db || !process.env.AUTH_SECRET) return null;
  const review =
    userId &&
    (await db.review.findUnique({
      where: { userId_productSlug: { userId, productSlug: slug } },
      select: { published: true },
    }));
  return (
    <div className="review">
      {status && Object.hasOwn(messages, status) && (
        <p role={status === "submitted" ? "status" : "alert"}>
          {messages[status]}
        </p>
      )}
      {!userId ? (
        <p>
          <Link href="/account">Sign in</Link> to review a lamp from a shipped
          order.
        </p>
      ) : review ? (
        <p>
          {review.published
            ? "Your review is published."
            : "Your review is saved and is currently unpublished."}
        </p>
      ) : (await hasShippedLamp(db, userId, slug)) ? (
        <form className="stack-form" action={submitReview}>
          <h3>Write a review</h3>
          <p className="form-note">
            Published reviews show your account name and the text you submit.
          </p>
          <input type="hidden" name="slug" value={slug} />
          <label>
            Rating
            <select name="rating" required defaultValue="">
              <option value="" disabled>
                Select a rating
              </option>
              {[5, 4, 3, 2, 1].map((rating) => (
                <option key={rating} value={rating}>
                  {rating} out of 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Your review
            <textarea
              name="body"
              required
              minLength={10}
              maxLength={1500}
              rows={4}
            />
          </label>
          <button type="submit" className="button dark">
            Submit review
          </button>
        </form>
      ) : (
        <p>You can review this lamp after an order for it ships.</p>
      )}
    </div>
  );
}
