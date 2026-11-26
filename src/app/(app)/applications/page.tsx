import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { ActionLink, Badge, Panel, StatCard, StatusPill } from "@/components/app/ui";
import { applicationTimeline } from "@/lib/app-data";
import { applicationStats, applications } from "@/lib/deck-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "My applications" };
export const dynamic = "force-dynamic";

const stages = [
  { key: "Applied", label: "Applied", hint: "Waiting for review", tone: "grey" as const },
  { key: "Shortlisted", label: "Shortlisted", hint: "In the queue", tone: "green" as const },
  { key: "Interview", label: "Interview", hint: "Scheduled", tone: "blue" as const },
  { key: "Offered", label: "Offer", hint: "Decisions", tone: "teal" as const },
];

const columnAccent: Record<string, string> = {
  Applied: "bg-slate-ink",
  Shortlisted: "bg-positive",
  Interview: "bg-[#1d4ed8]",
  Offered: "bg-teal",
};

export default async function ApplicationsPage() {
  const viewer = await requireStudent();

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="My applications"
        description="Every application your placement cell can see, from first click to offer."
        initials={viewer.initials}
        actions={<ActionLink href="/jobs" icon="briefcase" tone="primary">Find more roles</ActionLink>}
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {applicationStats.map((stat, index) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={index === 0 ? "briefcase" : index === 1 ? "star" : index === 2 ? "calendar" : "award"}
            tone={index === 3 ? "amber" : "teal"}
            hint={
              index === 0
                ? "4 roles this season"
                : index === 1
                  ? "2 in progress"
                  : index === 2
                    ? "1 this Friday"
                    : "keep going"
            }
          />
        ))}
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel className="bg-ink text-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
                Next up
              </p>
              <h2 className="mt-1.5 text-[16px] font-bold">Interview with Nova Analytics</h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-white/60">
                <span className="inline-flex items-center gap-1">
                  <Icon name="calendar" className="h-3.5 w-3.5" /> Friday, 10:30 AM
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="clock" className="h-3.5 w-3.5" /> 45 minutes
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="video" className="h-3.5 w-3.5" /> Online
                </span>
              </p>
            </div>
            <span className="rounded-full bg-teal/20 px-2.5 py-1 text-[11px] font-bold text-teal">
              Junior Data Analyst
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {["Review 3 SQL questions", "Prepare STAR answers", "Test your camera"].map((task) => (
              <span
                key={task}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-white/70"
              >
                <Icon name="check" className="h-3 w-3 text-teal" />
                {task}
              </span>
            ))}
          </div>

          <button
            type="button"
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
          >
            Open prep checklist <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </button>
        </Panel>

        <Panel>
          <SectionHeading
            title="Pipeline"
            description="Move a card forward when you hear back"
            className="mb-3"
          />
          <div className="grid grid-cols-4 gap-2">
            {stages.map((stage) => {
              const count = applications.filter((row) => row.status === stage.key).length;
              return (
                <div key={stage.key} className="rounded-xl border border-line-soft bg-mist/60 p-2.5">
                  <span className={`block h-1 w-6 rounded-full ${columnAccent[stage.key]}`} />
                  <p className="tabular mt-2 text-[18px] leading-none font-bold text-ink">{count}</p>
                  <p className="mt-1 text-[10.5px] font-semibold text-slate-ink">{stage.label}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
            <Icon name="shield" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
            Statuses are updated by your college placement cell.
          </p>
        </Panel>
      </section>

      <section className="mt-6">
        <SectionHeading
          title="Application board"
          description="Drag-free for now — status changes are made by the placement cell"
        />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {stages.map((stage) => {
            const rows = applications.filter((row) => row.status === stage.key);
            return (
              <div key={stage.key} className="rounded-2xl border border-line bg-white/60 p-2.5">
                <div className="flex items-center justify-between px-1 pb-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${columnAccent[stage.key]}`} />
                    <p className="text-[12px] font-bold text-ink">{stage.label}</p>
                    <span className="rounded-full bg-mist px-1.5 text-[10.5px] font-semibold text-slate-ink">
                      {rows.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {rows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line bg-white px-3 py-6 text-center">
                      <p className="text-[11.5px] font-medium text-muted">{stage.hint}</p>
                    </div>
                  ) : (
                    rows.map((row) => (
                      <article key={row.job} className="app-card-interactive p-3">
                        <p className="text-[12.5px] leading-snug font-semibold text-ink">{row.job}</p>
                        <p className="mt-0.5 text-[11px] text-slate-ink">{row.company}</p>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10.5px] text-muted">
                            <Icon name="calendar" className="h-3 w-3" /> {row.applied}
                          </span>
                          <StatusPill status={row.status} />
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel>
          <SectionHeading title="Updates" description="Latest note from each application" className="mb-3" />
          <ol className="space-y-3">
            {applicationTimeline.map((item) => (
              <li key={item.job} className="flex gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal ring-4 ring-teal-tint" />
                <div className="min-w-0 flex-1 border-b border-line-soft pb-3 last:border-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[12.5px] font-semibold text-ink">{item.job}</p>
                    <span className="text-[11px] text-muted">· {item.company}</span>
                    <StatusPill status={item.status} className="ml-auto" />
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-slate-ink">{item.note}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel>
          <SectionHeading title="Keep the momentum" className="mb-3" />
          <div className="space-y-2">
            <Link href="/learn" className="flex items-center gap-2.5 rounded-xl border border-line-soft p-2.5 hover:bg-mist">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-tint text-teal-deep">
                <Icon name="bookOpen" className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-ink">Interview skills track</p>
                <p className="text-[11px] text-slate-ink">44% complete · 12 min left</p>
              </div>
              <Icon name="chevronRight" className="h-4 w-4 text-muted" />
            </Link>
            <Link href="/resume" className="flex items-center gap-2.5 rounded-xl border border-line-soft p-2.5 hover:bg-mist">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-tint text-[#b45309]">
                <Icon name="resume" className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-ink">Refresh your resume</p>
                <p className="text-[11px] text-slate-ink">2 mentor suggestions pending</p>
              </div>
              <Icon name="chevronRight" className="h-4 w-4 text-muted" />
            </Link>
          </div>
          <div className="mt-3 rounded-xl bg-mist px-3 py-2.5">
            <p className="text-[11.5px] leading-relaxed text-slate-ink">
              Applications from students who practise daily get shortlisted{" "}
              <span className="font-semibold text-ink">2.4× more often</span>.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}
