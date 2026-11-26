import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { DepartmentScoreChart, MiniBars } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import {
  courseCompletion,
  engagementByYear,
  placementFunnel,
  skillDemand,
} from "@/lib/app-data";
import { departmentScores } from "@/lib/deck-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function CollegeAnalyticsPage() {
  const viewer = await requireStaff();

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Analytics"
        description="How the college is performing across practice, engagement and placements this term."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="grey">Aug – Nov 2026</Badge>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-ink-soft"
            >
              <Icon name="download" className="h-3.5 w-3.5" /> Export report
            </button>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Avg. score" value="76%" icon="target" trend={{ direction: "up", label: "+5 pts" }} hint="vs last term" />
        <StatCard label="Weekly active" value="71%" icon="users" tone="blue" trend={{ direction: "up", label: "+4 pts" }} hint="1,760 students" />
        <StatCard label="Placement rate" value="13%" icon="briefcase" tone="amber" trend={{ direction: "up", label: "+2 pts" }} hint="of eligible" />
        <StatCard label="Course completion" value="68%" icon="bookOpen" tone="ink" hint="4 tracks" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <PanelHeader
            title="Department performance"
            description="Average daily-test score, this month"
            icon="chart"
          />
          <div className="mt-4 h-[250px]">
            <DepartmentScoreChart data={departmentScores} />
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Placement funnel"
            description="640 eligible students this term"
            icon="layers"
          />
          <ul className="mt-4 space-y-3">
            {placementFunnel.map((stage, index) => (
              <li key={stage.label}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] font-medium text-ink">{stage.label}</span>
                  <span className="flex items-baseline gap-2">
                    <span className="tabular text-[12.5px] font-bold text-ink">{stage.count}</span>
                    <span className="tabular text-[10.5px] text-muted">{stage.pct}%</span>
                  </span>
                </div>
                <Progress
                  value={stage.pct}
                  height="h-2"
                  className="mt-1.5"
                  tone={index === placementFunnel.length - 1 ? "positive" : "teal"}
                />
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-slate-ink">
            Interview-to-offer conversion is <span className="font-semibold text-ink">71%</span>, up
            from 64% last term.
          </p>
        </Panel>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel>
          <PanelHeader title="Skills employers ask for" description="From published drives" icon="sparkles" />
          <ul className="mt-3 space-y-2.5">
            {skillDemand.map((skill) => (
              <li key={skill.label}>
                <div className="flex items-baseline justify-between text-[11.5px]">
                  <span className="font-medium text-ink">{skill.label}</span>
                  <span className="tabular text-slate-ink">{skill.value}%</span>
                </div>
                <Progress value={skill.value} height="h-1.5" className="mt-1" />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-ink">
            Python and SQL appear in 6 of the 9 open drives.
          </p>
        </Panel>

        <Panel>
          <PanelHeader title="Engagement by year" description="Weekly active students" icon="users" />
          <div className="mt-4">
            <MiniBars data={engagementByYear} max={100} />
          </div>
          <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-slate-ink">
            Final-year students dip during interview season — expected, but worth a reminder.
          </p>
        </Panel>

        <Panel>
          <PanelHeader title="Course completion" description="Students finishing each track" icon="bookOpen" />
          <ul className="mt-3 space-y-3">
            {courseCompletion.map((course) => (
              <li key={course.label}>
                <div className="flex items-baseline justify-between text-[11.5px]">
                  <span className="font-medium text-ink">{course.label}</span>
                  <span className="tabular font-semibold text-ink">{course.value}%</span>
                </div>
                <Progress
                  value={course.value}
                  height="h-1.5"
                  className="mt-1"
                  tone={course.value < 50 ? "amber" : "teal"}
                />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-ink">
            Interview skills is the weakest track — 2 new videos are queued for this week.
          </p>
        </Panel>
      </section>

      <section className="mt-4">
        <SectionHeading title="What the data suggests" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: "target" as const,
              title: "Push MBA scores",
              body: "MBA averages 69%, the lowest department. Two extra practice sets a week would close the gap.",
            },
            {
              icon: "video" as const,
              title: "Publish interview content",
              body: "Interview skills completion is 44%. Short, practical clips outperform long lectures here.",
            },
            {
              icon: "briefcase" as const,
              title: "Shortlist faster",
              body: "196 students are shortlisted but only 121 interviewed. Faster scheduling lifts placement rate.",
            },
          ].map((insight) => (
            <Panel key={insight.title} className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-tint text-teal-deep">
                <Icon name={insight.icon} className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-ink">{insight.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">{insight.body}</p>
              </div>
            </Panel>
          ))}
        </div>
      </section>
    </>
  );
}
