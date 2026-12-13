import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { WithdrawButton } from "@/components/app/student-actions";
import { ActionLink, Badge, EmptyState, Panel, StatCard, StatusPill, Table } from "@/components/app/ui";
import { listApplications } from "@/lib/student/jobs";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "My applications" };
export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;

  let summary = null;
  let error: string | null = null;
  if (userId !== "preview") {
    try {
      summary = await listApplications(userId);
    } catch {
      error = "Could not load your applications. Reload the page.";
    }
  }

  const rows = summary?.rows ?? [];
  const active = rows.filter((row) => row.status !== "WITHDRAWN" && row.status !== "REJECTED");

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="My applications"
        description="Every application your placement cell can see, from first click to offer."
        initials={viewer.initials}
        actions={
          <ActionLink href="/jobs" icon="briefcase" tone="primary">
            Find more roles
          </ActionLink>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Active" value={`${active.length}`} icon="briefcase" tone="teal" />
        <StatCard
          label="Shortlisted"
          value={`${summary?.stats.shortlisted ?? 0}`}
          icon="star"
          tone="blue"
        />
        <StatCard
          label="Interviews"
          value={`${summary?.stats.interview ?? 0}`}
          icon="calendar"
          tone="amber"
        />
        <StatCard label="Offers" value={`${summary?.stats.offered ?? 0}`} icon="award" tone="ink" />
      </section>

      {error ? (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">
          {error}
        </div>
      ) : null}

      <section className="mt-6">
        <SectionHeading
          title="All applications"
          description="Statuses are updated by your college placement cell."
        />
        <Panel padded={false} className="overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon="briefcase"
                title="No applications yet"
                description="Apply to a role and it will appear here with its live status."
                action={
                  <ActionLink href="/jobs" tone="primary">
                    Browse jobs
                  </ActionLink>
                }
              />
            </div>
          ) : (
            <Table
              caption="Your job applications"
              head={["Role", "Employer", "Applied", "Match", "Status", ""]}
              rows={rows.map((row) => [
                <Link
                  key="role"
                  href={`/jobs/${row.job.id}`}
                  className="text-[12.5px] font-semibold text-ink hover:text-teal-deep"
                >
                  {row.job.title}
                </Link>,
                <span key="employer" className="text-[12px] text-slate-ink">
                  {row.job.employer}
                </span>,
                <span key="date" className="text-[12px] text-slate-ink">
                  {row.appliedLabel}
                </span>,
                <span key="match" className="text-[12px] font-semibold text-ink">
                  {row.matchScore !== null ? `${row.matchScore}%` : "—"}
                </span>,
                <StatusPill key="status" status={row.status} />,
                <div key="action" className="flex flex-col items-end gap-1.5">
                  <a
                    href={`/api/v1/student/applications/${row.id}/pdf`}
                    className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-mist"
                  >
                    Resume PDF
                  </a>
                  {row.canWithdraw ? (
                    <WithdrawButton applicationId={row.id} />
                  ) : (
                    <span className="text-[11px] text-muted">
                      {row.status === "WITHDRAWN" ? "Withdrawn" : "Locked"}
                    </span>
                  )}
                </div>,
              ])}
            />
          )}
        </Panel>
      </section>

      {active.some((row) => row.coverNote) ? (
        <section className="mt-6">
          <SectionHeading title="Your notes" description="What you sent with each application" />
          <div className="grid gap-3 md:grid-cols-2">
            {active
              .filter((row) => row.coverNote)
              .map((row) => (
                <Panel key={row.id}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-ink">{row.job.title}</p>
                    <StatusPill status={row.status} />
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-ink">{row.coverNote}</p>
                </Panel>
              ))}
          </div>
        </section>
      ) : null}

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <Panel className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
            <Icon name="shield" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Withdraw rules</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              You can withdraw while an application is Applied, Shortlisted or Interview. After an
              offer, contact your placement cell.
            </p>
          </div>
        </Panel>
        <Panel className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
            <Icon name="resume" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Snapshot is frozen</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              Employers see the resume you had when you applied, even if you edit it later.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}
