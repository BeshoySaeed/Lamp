import { notFound } from "next/navigation";
import { PageIntro } from "@/components/site";
import { seo } from "@/lib/seo";
import { localSetupDatabase } from "@/lib/local-admin";
import { createFirstAdmin } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = seo(
  "Set up your administrator",
  "Local Vesper setup.",
  "/admin/setup",
  undefined,
  true,
);

export default async function AdminSetup({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  if (!(await localSetupDatabase())) notFound();
  const query = await searchParams;
  return (
    <div className="wrap page">
      <PageIntro
        title="Set up your administrator"
        description="Create the first administrator for this local Vesper store. The setup page closes as soon as the account is created."
      />
      <form action={createFirstAdmin} className="stack-form">
        {query.status && (
          <p role="alert">
            {query.status === "retry"
              ? "Use an email address that does not already have a Vesper account."
              : "Use a password with at least 12 characters and make sure both password fields match."}
          </p>
        )}
        <label>
          Name
          <input
            name="name"
            autoComplete="name"
            minLength={2}
            maxLength={90}
            required
          />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </label>
        <label>
          Confirm password
          <input
            name="confirmation"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </label>
        <button className="button dark">Create administrator</button>
      </form>
    </div>
  );
}
