import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { MarkAllReadButton } from "@/components/app/learn-actions";
import { Badge, EmptyState, Panel } from "@/components/app/ui";
import { listNotifications } from "@/lib/student/notifications";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;

  const feed =
    userId !== "preview" ? await listNotifications(userId, 50).catch(() => null) : null;
  const rows = feed?.rows ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Notifications"
        description="Updates about your tests, applications, library and college."
        initials={viewer.initials}
        actions={<MarkAllReadButton unread={feed?.unread ?? 0} />}
      />

      <section className="mt-6">
        <Panel padded={false} className="overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon="bell"
                title="Nothing new"
                description="Practice results, application updates and library reminders arrive here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line-soft">
              {rows.map((row) => (
                <li key={row.id} className="flex items-start gap-3 px-5 py-3.5">
                  <span
                    className={
                      row.read
                        ? "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-line"
                        : "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal"
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
                      {!row.read ? <Badge tone="teal">New</Badge> : null}
                    </div>
                    {row.body ? <p className="mt-0.5 text-[11.5px] text-slate-ink">{row.body}</p> : null}
                    <p className="mt-1 text-[10.5px] text-muted">
                      {new Date(row.createdAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  {row.link ? (
                    <Link href={row.link} className="text-[11.5px] font-semibold text-teal-deep">
                      Open
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>
    </>
  );
}
