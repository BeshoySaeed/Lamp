import type { ReactNode } from "react";
import { Check, AlertCircle } from "lucide-react";
import type { Metadata } from "next";

export function adminMeta(title: string): Metadata {
  return { title, robots: { index: false, follow: false } };
}
export function AdminTitle({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="ops-page-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "good" | "warning";
}) {
  return <span className={"ops-badge ops-badge-" + tone}>{children}</span>;
}
export function Feedback({
  message,
  error = false,
}: {
  message?: string;
  error?: boolean;
}) {
  if (!message) return null;
  const Icon = error ? AlertCircle : Check;
  return (
    <p
      className={"ops-feedback" + (error ? " ops-feedback-error" : "")}
      role={error ? "alert" : "status"}
    >
      <Icon size={17} aria-hidden="true" />
      {message}
    </p>
  );
}
export function Panel({
  title,
  caption,
  action,
  children,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ops-panel">
      <div className="ops-panel-heading">
        <div>
          <h2>{title}</h2>
          {caption && <p>{caption}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export const adminDate = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});
export const orderStatuses = {
  TEST_CONFIRMED: { label: "Test confirmed", tone: "warning" },
  AWAITING_PAYMENT: { label: "Awaiting card payment", tone: "warning" },
  CONFIRMED: { label: "Ready to fulfill", tone: "good" },
  SHIPPED: { label: "Shipped", tone: "good" },
  DELIVERED: { label: "Delivered", tone: "good" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
} as const;
