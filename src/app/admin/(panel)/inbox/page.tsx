import { requireAdmin } from "@/lib/admin";
import { AdminTitle, Panel, adminDate, adminMeta } from "@/components/admin/ui";

export const metadata = adminMeta("Inbox");
export default async function InboxAdmin() {
  const db = await requireAdmin();
  const inquiries = await db.inquiry.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return (
    <>
      <AdminTitle
        title="Inbox"
        description="Read messages sent through the storefront contact form."
      />
      <Panel title="Recent messages" caption="The 20 most recent inquiries.">
        {inquiries.length ? (
          <ul className="ops-inbox">
            {inquiries.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.email}</strong>
                  <time dateTime={item.createdAt.toISOString()}>
                    {adminDate.format(item.createdAt)}
                  </time>
                </div>
                {item.topic && (
                  <p>
                    <strong>{item.topic}</strong>
                  </p>
                )}
                <p>{item.message}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ops-empty">No messages yet.</p>
        )}
      </Panel>
    </>
  );
}
