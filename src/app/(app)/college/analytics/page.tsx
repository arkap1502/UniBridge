import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { ExportAnalyticsButton, type AnalyticsExportRow } from "@/components/app/college-analytics";
import { DepartmentScoreChart, MiniBars } from "@/components/app/charts";
import { Icon, type IconName } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import { ACADEMIC_ROLES } from "@/lib/college/access";
import { getCollegeAnalytics } from "@/lib/college/analytics";
import { requireCollegeRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

const insightIcons: Record<string, IconName> = {
  "weakest-department": "target",
  "weakest-course": "video",
  "shortlist-follow-up": "briefcase",
};

export default async function CollegeAnalyticsPage() {
  const viewer = await requireCollegeRole(ACADEMIC_ROLES);
  const data = await getCollegeAnalytics(viewer.context.college?.id ?? "");
  const { stats } = data;

  const departmentData = data.departmentPerformance.map((row) => ({
    label: row.department,
    value: row.score,
  }));
  const funnelCount = data.placementFunnel.reduce((sum, stage) => sum + stage.count, 0);
  const interviewed = data.placementFunnel.find((stage) => stage.status === "INTERVIEW")?.count ?? 0;
  const offered = data.placementFunnel
    .filter((stage) => stage.status === "OFFERED" || stage.status === "JOINED")
    .reduce((sum, stage) => sum + stage.count, 0);
  const offerConversion = interviewed > 0 ? Math.round((offered / interviewed) * 100) : null;
  const topSkills = data.skillDemand.slice(0, 2).map((skill) => skill.skill);
  const weakestCourse = [...data.courseCompletion].sort((a, b) => a.percent - b.percent)[0];

  const exportRows: AnalyticsExportRow[] = [
    { section: "Summary", label: "Average daily-test score (30 days)", value: stats.averageScore === null ? "—" : `${stats.averageScore}%` },
    { section: "Summary", label: "Weekly active students", value: `${stats.weeklyActive} of ${stats.approvedStudents} (${stats.weeklyActivePercent}%)` },
    { section: "Summary", label: "Placement rate", value: `${stats.placementRate}% (${stats.placed} placed)` },
    { section: "Summary", label: "Course completion", value: `${stats.courseCompletion}%` },
    { section: "Summary", label: "Open drives", value: stats.openDrives },
    ...data.departmentPerformance.map((row) => ({
      section: "Department performance",
      label: row.department,
      value: `${row.score}% across ${row.students} students`,
    })),
    ...data.placementFunnel.map((stage) => ({
      section: "Placement funnel",
      label: stage.label,
      value: stage.count,
    })),
    ...data.skillDemand.map((skill) => ({
      section: "Skill demand",
      label: skill.skill,
      value: `${skill.percent}% of ${stats.openDrives} open drives`,
    })),
    ...data.courseCompletion.map((course) => ({
      section: "Course completion",
      label: course.title,
      value: `${course.percent}% (${course.completed} of ${course.started} videos)`,
    })),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Analytics"
        description="How the college is performing across practice, engagement and placements right now."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="grey">Last 30 days</Badge>
            <ExportAnalyticsButton rows={exportRows} />
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Avg. score"
          value={stats.averageScore === null ? "—" : `${stats.averageScore}%`}
          icon="target"
          hint="submitted tests, 30 days"
        />
        <StatCard
          label="Weekly active"
          value={`${stats.weeklyActivePercent}%`}
          icon="users"
          tone="blue"
          hint={`${stats.weeklyActive} of ${stats.approvedStudents} students`}
        />
        <StatCard
          label="Placement rate"
          value={`${stats.placementRate}%`}
          icon="briefcase"
          tone="amber"
          hint={`${stats.placed} placed of ${stats.approvedStudents}`}
        />
        <StatCard
          label="Course completion"
          value={`${stats.courseCompletion}%`}
          icon="bookOpen"
          tone="ink"
          hint={`${stats.openDrives} open drives`}
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <PanelHeader
            title="Department performance"
            description="Average daily-test score, this month"
            icon="chart"
          />
          {departmentData.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon="chart"
                title="No test data yet"
                description="Department averages appear once verified students submit daily tests."
              />
            </div>
          ) : (
            <>
              <div className="mt-4 h-[250px]">
                <DepartmentScoreChart data={departmentData} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft pt-3 text-[11.5px] text-slate-ink">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-teal" /> Department average
                </span>
                <span>Highest: {departmentData[0]?.label} · {departmentData[0]?.value}%</span>
                <span>
                  Lowest: {departmentData[departmentData.length - 1]?.label} ·{" "}
                  {departmentData[departmentData.length - 1]?.value}%
                </span>
              </div>
            </>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title="Placement funnel"
            description={`${funnelCount} application${funnelCount === 1 ? "" : "s"} across ${stats.openDrives} open drive${stats.openDrives === 1 ? "" : "s"}`}
            icon="layers"
          />
          {funnelCount === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon="briefcase"
                title="No applications yet"
                description="Publish a drive and applications will build the funnel here."
              />
            </div>
          ) : (
            <>
              <ul className="mt-4 space-y-3">
                {data.placementFunnel.map((stage, index) => (
                  <li key={stage.status}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[12px] font-medium text-ink">{stage.label}</span>
                      <span className="flex items-baseline gap-2">
                        <span className="tabular text-[12.5px] font-bold text-ink">{stage.count}</span>
                        <span className="tabular text-[10.5px] text-muted">{stage.percent}%</span>
                      </span>
                    </div>
                    <Progress
                      value={stage.percent}
                      height="h-2"
                      className="mt-1.5"
                      tone={index === data.placementFunnel.length - 1 ? "positive" : "teal"}
                    />
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-slate-ink">
                {offerConversion === null
                  ? "No interviews yet, so conversion cannot be measured."
                  : `Interview-to-offer conversion is ${offerConversion}% (${offered} of ${interviewed}).`}
              </p>
            </>
          )}
        </Panel>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel>
          <PanelHeader title="Skills employers ask for" description="From open drives" icon="sparkles" />
          {data.skillDemand.length === 0 ? (
            <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
              No open drives list required skills yet.
            </p>
          ) : (
            <>
              <ul className="mt-3 space-y-2.5">
                {data.skillDemand.map((skill) => (
                  <li key={skill.skill}>
                    <div className="flex items-baseline justify-between text-[11.5px]">
                      <span className="font-medium text-ink">{skill.skill}</span>
                      <span className="tabular text-slate-ink">{skill.percent}%</span>
                    </div>
                    <Progress value={skill.percent} height="h-1.5" className="mt-1" />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-ink">
                {topSkills.length > 0
                  ? `${topSkills.join(" and ")} appear in ${data.skillDemand[0]?.drives} of the ${stats.openDrives} open drives.`
                  : null}
              </p>
            </>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            title="Engagement by year"
            description="Weekly active students by graduation year"
            icon="users"
          />
          {data.engagementByYear.length === 0 ? (
            <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
              Add students with a graduation year to compare engagement.
            </p>
          ) : (
            <>
              <div className="mt-4">
                <MiniBars data={data.engagementByYear} max={100} />
              </div>
              <p className="mt-3 border-t border-line-soft pt-3 text-[11px] leading-relaxed text-slate-ink">
                Percent of each class that submitted a daily test in the last 7 days.
              </p>
            </>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Course completion" description="Videos finished per course" icon="bookOpen" />
          {data.courseCompletion.length === 0 ? (
            <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
              Students have not started any course videos yet.
            </p>
          ) : (
            <>
              <ul className="mt-3 space-y-3">
                {data.courseCompletion.slice(0, 5).map((course) => (
                  <li key={course.courseId}>
                    <div className="flex items-baseline justify-between text-[11.5px]">
                      <span className="truncate pr-2 font-medium text-ink">{course.title}</span>
                      <span className="tabular font-semibold text-ink">{course.percent}%</span>
                    </div>
                    <Progress
                      value={course.percent}
                      height="h-1.5"
                      className="mt-1"
                      tone={course.percent < 50 ? "amber" : "teal"}
                    />
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-ink">
                {weakestCourse
                  ? `${weakestCourse.title} is finished by ${weakestCourse.percent}% of the students who start it.`
                  : null}
              </p>
            </>
          )}
        </Panel>
      </section>

      <section className="mt-4">
        <SectionHeading title="What the data suggests" />
        <div className="grid gap-3 sm:grid-cols-3">
          {data.insights.map((insight) => (
            <Panel key={insight.key} className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-tint text-teal-deep">
                <Icon name={insightIcons[insight.key] ?? "sparkles"} className="h-4 w-4" />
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
