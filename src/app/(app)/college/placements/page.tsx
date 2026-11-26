import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader, Progress, StatCard, StatusPill } from "@/components/app/ui";
import { driveSchedule, drives, placementFunnel } from "@/lib/app-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Placements" };
export const dynamic = "force-dynamic";

const scheduleTone = {
  teal: "bg-teal-tint text-teal-deep",
  blue: "bg-[#dbeafe] text-[#1d4ed8]",
  amber: "bg-amber-tint text-[#b45309]",
} as const;

export default async function CollegePlacementsPage() {
  const viewer = await requireStaff();

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Placements"
        description="Publish drives, track shortlists and keep every department moving toward offers."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="download" className="h-3.5 w-3.5" /> Export
            </button>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
            >
              <Icon name="plus" className="h-3.5 w-3.5" /> New drive
            </button>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Open drives" value="9" icon="briefcase" hint="3 close this month" />
        <StatCard label="Applications" value="84" icon="clipboard" tone="blue" trend={{ direction: "up", label: "+22" }} hint="this week" />
        <StatCard label="Shortlisted" value="32" icon="star" tone="amber" hint="awaiting interviews" />
        <StatCard label="Offers" value="86" icon="award" tone="ink" hint="this term" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Active drives"
              description="Live application counts by company"
              icon="briefcase"
              action={<Badge tone="teal">9 open</Badge>}
            />
            <ul className="mt-4 space-y-2.5">
              {drives.map((drive) => (
                <li key={drive.company} className="rounded-2xl border border-line-soft bg-white p-3.5 transition hover:border-teal/35">
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-[14px] font-bold text-white">
                      {drive.company[0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-semibold text-ink">{drive.role}</p>
                        <StatusPill status={drive.status === "Verified" ? "Verified" : drive.status === "In review" ? "In review" : "Pending"} />
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-slate-ink">
                        {drive.company} · applications close {drive.date}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <Progress
                          value={(drive.shortlisted / drive.applicants) * 100}
                          height="h-1.5"
                          className="flex-1"
                          tone={drive.tone === "amber" ? "amber" : "teal"}
                        />
                        <span className="whitespace-nowrap text-[10.5px] font-medium text-slate-ink">
                          {drive.shortlisted}/{drive.applicants} shortlisted
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        aria-label={`More actions for ${drive.company}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-slate-ink transition hover:bg-mist"
                      >
                        <Icon name="sliders" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader
              title="Eligible but not applied"
              description="Students who clear the criteria and have not opened the drive"
              icon="users"
              action={<Badge tone="amber">76 students</Badge>}
            />
            <div className="mt-3">
              <EmptyState
                icon="bell"
                title="Send a nudge before Friday"
                description="One reminder to students who match Acme Tech but have not applied."
                action={
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                  >
                    <Icon name="bell" className="h-3.5 w-3.5" /> Remind 76 students
                  </button>
                }
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Today's schedule" description="Placement cell calendar" icon="calendar" />
            <ol className="mt-3 space-y-2.5">
              {driveSchedule.map((item) => (
                <li key={item.time} className="flex gap-2.5">
                  <span className="tabular w-[42px] shrink-0 pt-0.5 text-[11px] font-semibold text-slate-ink">
                    {item.time}
                  </span>
                  <div className="flex-1 border-l-2 border-line pl-2.5">
                    <p className="text-[12px] font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-ink">{item.detail}</p>
                  </div>
                  <span className={`h-6 w-6 shrink-0 rounded-lg ${scheduleTone[item.tone]}`} aria-hidden="true" />
                </li>
              ))}
            </ol>
            <button
              type="button"
              className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[11.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="plus" className="h-3.5 w-3.5" /> Add calendar event
            </button>
          </Panel>

          <Panel>
            <PanelHeader title="This term's funnel" icon="layers" />
            <ul className="mt-3 space-y-2.5">
              {placementFunnel.map((stage) => (
                <li key={stage.label}>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-slate-ink">{stage.label}</span>
                    <span className="tabular font-semibold text-ink">{stage.count}</span>
                  </div>
                  <Progress
                    value={stage.pct}
                    height="h-1.5"
                    className="mt-1"
                    tone={stage.label === "Placed" ? "positive" : "teal"}
                  />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
              Reminder
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-white/70">
              Publish drives at least 10 days before the deadline so students get two weekly matches.
            </p>
          </Panel>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading title="Recently closed" description="Kept for reporting and student feedback" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { company: "Brightline Labs", role: "QA Engineer", placed: 6, month: "Oct" },
            { company: "Sundarban Logistics", role: "Ops Trainee", placed: 4, month: "Oct" },
            { company: "Kolkata Health", role: "Nursing Intern", placed: 9, month: "Sep" },
          ].map((item) => (
            <Panel key={item.company} className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mist text-[12px] font-bold text-slate-ink">
                {item.company[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-ink">{item.role}</p>
                <p className="text-[11px] text-slate-ink">
                  {item.company} · {item.month}
                </p>
              </div>
              <Badge tone="green">{item.placed} placed</Badge>
            </Panel>
          ))}
        </div>
      </section>
    </>
  );
}
