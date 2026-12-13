import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel } from "@/components/app/ui";
import { listAnnouncements } from "@/lib/college/announcements";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

export default async function AnnouncementsPage() {
  const viewer = await requireStudent();
  const collegeId = viewer.context.college?.id ?? "";
  const rows =
    viewer.context.user.id !== "preview" && collegeId
      ? await listAnnouncements(collegeId, { publishedOnly: true }).catch(() => [])
      : [];

  return (
    <>
      <PageHeader
        eyebrow="Campus"
        title="Announcements"
        description="Notices from your college placement cell and faculty."
        initials={viewer.initials}
      />

      <section className="mt-6">
        {rows.length === 0 ? (
          <EmptyState
            icon="bell"
            title="No announcements yet"
            description="Your college has not posted a notice. Check back later."
          />
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <Panel key={row.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-[14px] font-bold text-ink">{row.title}</h2>
                  <Badge tone="teal">
                    {new Date(row.publishedAt ?? row.createdAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </Badge>
                </div>
                <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-ink">
                  {row.body}
                </p>
              </Panel>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
