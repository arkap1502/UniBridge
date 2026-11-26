import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { DepartmentScoreChart } from "@/components/app/charts";
import { Icon, type IconName } from "@/components/app/icons";
import { ActionLink, Badge, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import { collegeActivity, collegePulse, recentVerifications } from "@/lib/app-data";
import { collegeStats, departmentScores, placementDrives } from "@/lib/deck-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "College overview" };
export const dynamic = "force-dynamic";

const statIcons: IconName[] = ["users", "trending", "briefcase", "award"];
const statTones: Array<"teal" | "amber" | "blue" | "ink"> = ["teal", "blue", "amber", "teal"];
const statHints = [
  "of 2,620 enrolled",
  "up 4 points vs last week",
  "3 close this month",
  "13% of eligible students",
];

const activityTone = {
  teal: "bg-teal-tint text-teal-deep",
  blue: "bg-[#dbeafe] text-[#1d4ed8]",
  amber: "bg-amber-tint text-[#b45309]",
} as const;

export default async function CollegeOverviewPage() {
  const viewer = await requireStaff();

  return (
    <>
      <PageHeader
        eyebrow={`${viewer.context.college?.name ?? "College"} · Autumn term`}
        title="College overview"
        description="Student activity, department performance and placement progress in one place."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <ActionLink href="/college/analytics" icon="chart">
              Full analytics
            </ActionLink>
            <ActionLink href="/college/placements" icon="plus" tone="primary">
              New drive
            </ActionLink>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {collegeStats.map((stat, index) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={statIcons[index] ?? "dot"}
            tone={statTones[index] ?? "teal"}
            hint={statHints[index]}
          />
        ))}
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader
            title="Average score by department"
            description="Across all daily tests this month"
            icon="chart"
            action={<Badge tone="green">+5 overall</Badge>}
          />
          <div className="mt-4 h-[240px]">
            <DepartmentScoreChart data={departmentScores} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft pt-3 text-[11.5px] text-slate-ink">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-teal" /> Department average
            </span>
            <span>Highest: Nursing · 84%</span>
            <span>Lowest: MBA · 69%</span>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Placement drives"
              description="Applications this week"
              icon="briefcase"
              action={<ActionLink href="/college/placements">Manage</ActionLink>}
            />
            <ul className="mt-3 space-y-3">
              {placementDrives.map((drive) => (
                <li key={drive.company}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-ink">{drive.company}</p>
                    <Badge tone={drive.tone === "amber" ? "amber" : "blue"}>{drive.note}</Badge>
                  </div>
                  <Progress
                    value={drive.note === "24 applied" ? 72 : drive.note === "11 applied" ? 46 : 88}
                    height="h-1.5"
                    className="mt-1.5"
                    tone={drive.tone === "amber" ? "amber" : "teal"}
                  />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="bg-ink text-white">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
                This week
              </p>
              <Icon name="sparkles" className="h-4 w-4 text-teal" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {collegePulse.map((item) => (
                <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
                  <p className="tabular text-[19px] leading-none font-bold text-white">{item.value}</p>
                  <p className="mt-1 text-[10.5px] leading-tight text-white/50">
                    {item.label} · {item.hint}
                  </p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <SectionHeading title="Recent activity" description="Placement cell and student events" className="mb-3" />
          <ol className="space-y-3">
            {collegeActivity.map((item) => (
              <li key={item.what} className="flex gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${activityTone[item.tone]}`}
                >
                  <Icon name="dot" className="h-2.5 w-2.5" />
                </span>
                <div className="min-w-0 flex-1 border-b border-line-soft pb-2.5 last:border-0 last:pb-0">
                  <p className="text-[12px] leading-snug text-ink">
                    <span className="font-semibold">{item.who}</span> {item.what}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">{item.when}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel>
          <PanelHeader
            title="Needs your attention"
            description="3 student verifications waiting"
            icon="alert"
            action={<ActionLink href="/college/verifications">Review</ActionLink>}
          />
          <ul className="mt-3 space-y-2">
            {recentVerifications.map((student) => (
              <li
                key={student.roll}
                className="flex items-center gap-2.5 rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[10.5px] font-bold text-ink ring-1 ring-line">
                  {student.name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-ink">{student.name}</p>
                  <p className="text-[10.5px] text-slate-ink">
                    {student.dept} · {student.roll}
                  </p>
                </div>
                <span className="whitespace-nowrap text-[10px] text-muted">{student.submitted}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              href="/college/students"
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[11.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="users" className="h-3.5 w-3.5" /> Students
            </Link>
            <Link
              href="/college/videos"
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[11.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="video" className="h-3.5 w-3.5" /> Videos
            </Link>
          </div>
        </Panel>
      </section>
    </>
  );
}
