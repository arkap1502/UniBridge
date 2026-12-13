import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { WithdrawButton } from "@/components/app/student-actions";
import { ActionLink, EmptyState, Panel, StatCard, StatusPill, Table } from "@/components/app/ui";
import { listApplications } from "@/lib/student/jobs";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "My applications" };
export const dynamic = "force-dynamic";

const STAGES = ["APPLIED", "SHORTLISTED", "INTERVIEW", "OFFERED", "JOINED"] as const;
const STAGE_LABELS: Record<string, string> = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview",
  OFFERED: "Offered",
  JOINED: "Joined",
};

const FILTERS = [
  ["", "All"],
  ["APPLIED", "Applied"],
  ["SHORTLISTED", "Shortlisted"],
  ["INTERVIEW", "Interview"],
  ["OFFERED", "Offered"],
  ["JOINED", "Joined"],
  ["REJECTED", "Rejected"],
  ["WITHDRAWN", "Withdrawn"],
] as const;

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireStudent();
  const params = await searchParams;
  const status = typeof params.status === "string" ? params.status : "";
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

  const allRows = summary?.rows ?? [];
  const rows = status ? allRows.filter((row) => row.status === status) : allRows;
  const active = allRows.filter((row) => row.status !== "WITHDRAWN" && row.status !== "REJECTED");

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
        <StatCard label="Shortlisted" value={`${summary?.stats.shortlisted ?? 0}`} icon="star" tone="blue" />
        <StatCard label="Interviews" value={`${summary?.stats.interview ?? 0}`} icon="calendar" tone="amber" />
        <StatCard label="Offers" value={`${summary?.stats.offered ?? 0}`} icon="award" tone="ink" />
      </section>

      {error ? (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">{error}</div>
      ) : null}

      {active.length > 0 ? (
        <section className="mt-6">
          <SectionHeading title="In progress" description="Where each application stands. Your placement cell sets these stages." />
          <div className="space-y-2">
            {active.slice(0, 5).map((row) => {
              const stageIndex = STAGES.indexOf(row.status as (typeof STAGES)[number]);
              return (
                <Panel key={row.id} className="p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-ink">
                      {row.job.title} <span className="font-normal text-slate-ink">· {row.job.employer}</span>
                    </p>
                    <StatusPill status={row.status} />
                  </div>
                  <ol className="mt-2.5 flex items-center gap-1" aria-label={`Progress: ${STAGE_LABELS[row.status] ?? row.status}`}>
                    {STAGES.map((stage, index) => {
                      const done = stageIndex >= index;
                      return (
                        <li key={stage} className="flex flex-1 items-center gap-1">
                          <span className={`h-1.5 flex-1 rounded-full ${done ? "bg-teal" : "bg-line"}`} />
                          <span className={`text-[9.5px] font-semibold ${done ? "text-teal-deep" : "text-muted"}`}>
                            {STAGE_LABELS[stage]}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </Panel>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="mt-6">
        <SectionHeading title="All applications" description="Statuses are updated by your college placement cell." />

        <div className="mb-3 flex flex-wrap gap-1.5">
          {FILTERS.map(([value, label]) => (
            <Link
              key={label}
              href={value ? `/applications?status=${value}` : "/applications"}
              className={
                status === value
                  ? "rounded-full border border-ink bg-ink px-2.5 py-1 text-[10.5px] font-semibold text-white"
                  : "rounded-full border border-line bg-white px-2.5 py-1 text-[10.5px] font-semibold text-slate-ink hover:border-teal/40"
              }
            >
              {label}
            </Link>
          ))}
        </div>

        <Panel padded={false} className="overflow-hidden">
          {rows.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon="briefcase"
                title={status ? "No applications in this stage" : "No applications yet"}
                description={status ? "Pick another filter or apply to a new role." : "Apply to a role and it will appear here with its live status."}
                action={<ActionLink href="/jobs" tone="primary">Browse jobs</ActionLink>}
              />
            </div>
          ) : (
            <Table
              caption="Your job applications"
              head={["Role", "Employer", "Applied", "Updated", "Match", "Status", ""]}
              rows={rows.map((row) => [
                <Link key="role" href={`/jobs/${row.job.id}`} className="text-[12.5px] font-semibold text-ink hover:text-teal-deep">
                  {row.job.title}
                </Link>,
                <span key="employer" className="text-[12px] text-slate-ink">{row.job.employer}</span>,
                <span key="date" className="text-[12px] text-slate-ink">{row.appliedLabel}</span>,
                <span key="updated" className="text-[12px] text-slate-ink">{row.updatedLabel}</span>,
                <span key="match" className="text-[12px] font-semibold text-ink">
                  {row.matchScore !== null ? `${row.matchScore}%` : "—"}
                </span>,
                <StatusPill key="status" status={row.status} />,
                <div key="action" className="flex flex-col items-end gap-1.5">
                  {row.hasPdf ? (
                    <a href={`/api/v1/student/applications/${row.id}/pdf`} className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-mist">
                      Resume PDF
                    </a>
                  ) : (
                    <span className="text-[10.5px] text-muted">No snapshot</span>
                  )}
                  {row.canWithdraw ? <WithdrawButton applicationId={row.id} /> : (
                    <span className="text-[11px] text-muted">{row.status === "WITHDRAWN" ? "Withdrawn" : "Locked"}</span>
                  )}
                </div>,
              ])}
            />
          )}
        </Panel>
      </section>

      {rows.some((row) => row.coverNote) ? (
        <section className="mt-6">
          <SectionHeading title="Your notes" description="What you sent with each application" />
          <div className="grid gap-3 md:grid-cols-2">
            {rows.filter((row) => row.coverNote).map((row) => (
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
              You can withdraw while an application is Applied, Shortlisted or Interview. After an offer, contact your placement cell.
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
