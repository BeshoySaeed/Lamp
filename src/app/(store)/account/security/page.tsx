import Link from "@/components/activity-link";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { emailDeliveryConfig } from "@/lib/transactional-email";
import { AccountLinkForm } from "@/components/account-link-form";
import { requestPasswordReset } from "@/app/account-security-actions";
import { db } from "@/lib/db";

export const metadata = {
  ...seo(
    "Account security",
    "Manage access to your Vesper account.",
    "/account/security",
    null,
    true,
  ),
  referrer: "no-referrer" as const,
};

const feedback: Record<string, string> = {
  requested: "If the account is eligible, you’ll receive a link by email.",
  reset: "Your password was updated. Sign in with your new password.",
  verified: "Your email address is verified.",
  invalid:
    "The link has expired, was already used, or the passwords didn’t match. Reopen your email or request a fresh link.",
  unavailable:
    "Account email is temporarily unavailable. Contact Vesper for help.",
};

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; status?: string }>;
}) {
  const query = await searchParams;
  const purpose =
    query.mode === "reset"
      ? "reset"
      : query.mode === "verify"
        ? "verify"
        : null;
  const enabled = !!db && !!emailDeliveryConfig();
  return (
    <div className="wrap page">
      <PageIntro
        title={
          purpose === "verify" ? "Verify your email" : "Reset your password"
        }
      />
      {query.status && Object.hasOwn(feedback, query.status) && (
        <p role="status">{feedback[query.status]}</p>
      )}
      {purpose ? (
        <AccountLinkForm purpose={purpose} />
      ) : enabled ? (
        <form className="stack-form" action={requestPasswordReset}>
          <label>
            Email{" "}
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <button className="button dark">Send recovery link</button>
        </form>
      ) : (
        <p>
          <Link href="/contact">Contact Vesper</Link> for help accessing your
          account.
        </p>
      )}
      <Link href="/account" className="arrow-link">
        Return to account
      </Link>
    </div>
  );
}
