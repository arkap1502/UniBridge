import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { AnnouncementComposer, AnnouncementRowActions } from "@/components/app/announcement-actions";
import { ActionLink, Badge, EmptyState, Panel } from "@/components/app/ui";
import { ACADEMIC_ROLES } from "@/lib/college/access";
import { listAnnouncements } from "@/lib/college/announcements";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Announcements" };
export const dynamic = "force-dynamic";

export default async function CollegeAnnouncementsPage() {
  const viewer = await requireStaff();
  const rows = await listAnnouncements(viewer.context.college?.id ?? "");
  const canManage = (ACADEMIC_ROLES as readonly string[]).includes(viewer.context.user.role);
  const published = rows.filter((row) => row.published).length;

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Announcements"
        description="Post notices to students of your college. Drafts stay private until you publish."
        initials={viewer.initials}
        actions={<ActionLink href="/college" icon="pie">Overview</ActionLink>}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <SectionHeading
            title="All announcements"
            description={`${published} published · ${rows.length - published} drafts`}
          />
          {rows.length === 0 ? (
            <EmptyState
              icon="bell"
              title="No announcements yet"
              description="Publish the first notice for your students."
            />
          ) : (
            <ul className="space-y-2.5">
              {rows.map((row) => (
                <li key={row.id} className="rounded-xl border border-line-soft p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted">
                        {new Date(row.createdAt).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <Badge tone={row.published ? "green" : "grey"}>
                      {row.published ? "Published" : "Draft"}
                    </Badge>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[11.5px] leading-relaxed text-slate-ink">
                    {row.body}
                  </p>
                  {canManage ? (
                    <div className="mt-2 flex justify-end">
                      <AnnouncementRowActions id={row.id} published={row.published} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <SectionHeading title="New announcement" description="Publish now or keep as a draft" />
          {canManage ? (
            <AnnouncementComposer />
          ) : (
            <p className="text-[11.5px] leading-relaxed text-slate-ink">
              Your role can read announcements but not publish. Ask an academic or placement
              colleague to post one.
            </p>
          )}
        </Panel>
      </section>
    </>
  );
}
