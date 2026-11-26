import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { Badge, FilterPills, Panel, Progress, StatCard, StatusPill, Table } from "@/components/app/ui";
import { collegeFilters, collegeStudents } from "@/lib/app-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Students" };
export const dynamic = "force-dynamic";

export default async function CollegeStudentsPage() {
  const viewer = await requireStaff();
  const needsHelp = collegeStudents.filter((student) => student.status === "Needs help").length;

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Students"
        description="Every approved student, their practice score and placement readiness."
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
              <Icon name="plus" className="h-3.5 w-3.5" /> Add student
            </button>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Approved students" value="2,480" icon="users" hint="94% of enrolled" />
        <StatCard label="Above 80% score" value="148" icon="target" tone="blue" hint="placement ready" />
        <StatCard label="Needs help" value={String(needsHelp)} icon="alert" tone="amber" hint="below 70% this month" />
        <StatCard label="New this term" value="86" icon="graduation" tone="ink" hint="verified by desk" />
      </section>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[320px]">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            aria-label="Search students"
            placeholder="Search name or roll number"
            className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-[13px] outline-none transition placeholder:text-muted hover:border-[#cbd5e1] focus:border-teal focus:ring-4 focus:ring-teal/15"
          />
        </div>
        <FilterPills items={collegeFilters} active="All departments" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_280px]">
        <Panel padded={false}>
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <SectionHeading
              title="All students"
              description="Sorted by most recent activity"
              className="mb-0"
            />
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-ink transition hover:bg-mist"
            >
              <Icon name="filter" className="h-3.5 w-3.5" /> Filters
            </button>
          </div>

          <Table
            caption="All students"
            head={["Student", "Department", "Score", "Streak", "Status", ""]}
            rows={collegeStudents.map((student) => [
              <div key={student.roll} className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-tint text-[10.5px] font-bold text-teal-deep">
                  {student.name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{student.name}</p>
                  <p className="text-[10.5px] text-slate-ink">{student.roll}</p>
                </div>
              </div>,
              <div key={`${student.roll}-dept`}>
                <p className="text-[12px] font-medium text-ink">{student.dept}</p>
                <p className="text-[10.5px] text-slate-ink">{student.year} year</p>
              </div>,
              <div key={`${student.roll}-score`} className="w-[86px]">
                <div className="flex items-baseline justify-between">
                  <span className="tabular text-[12px] font-semibold text-ink">{student.score}</span>
                </div>
                <Progress
                  value={Number.parseInt(student.score, 10)}
                  height="h-1"
                  className="mt-1"
                  tone={student.status === "Needs help" ? "amber" : "teal"}
                />
              </div>,
              <span key={`${student.roll}-streak`} className="tabular text-[12px] text-slate-ink">
                {student.streak}
              </span>,
              <StatusPill key={`${student.roll}-status`} status={student.status} />,
              <button
                key={`${student.roll}-more`}
                type="button"
                className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-slate-ink transition hover:bg-mist hover:text-ink"
              >
                View
              </button>,
            ])}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-3">
            <p className="text-[11.5px] text-slate-ink">Showing 8 of 2,480 students</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted disabled:opacity-50"
              >
                <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" />
              </button>
              <span className="rounded-lg bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">1</span>
              <button
                type="button"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink hover:bg-mist"
              >
                <Icon name="chevronRight" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <SectionHeading title="Department spread" className="mb-3" />
            <ul className="space-y-2.5">
              {[
                { label: "CSE", value: 720, tone: "teal" as const },
                { label: "ECE", value: 410, tone: "teal" as const },
                { label: "Nursing", value: 380, tone: "blue" as const },
                { label: "Education", value: 310, tone: "blue" as const },
                { label: "MBA", value: 260, tone: "amber" as const },
              ].map((dept) => (
                <li key={dept.label}>
                  <div className="flex items-baseline justify-between text-[11.5px]">
                    <span className="font-medium text-ink">{dept.label}</span>
                    <span className="tabular text-slate-ink">{dept.value}</span>
                  </div>
                  <Progress value={(dept.value / 720) * 100} height="h-1.5" className="mt-1" tone={dept.tone} />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="bg-amber-tint/60">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#b45309]">
                <Icon name="alert" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-[#92400e]">
                  {needsHelp} students need support
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#92400e]/80">
                  Scores below 70% for two weeks. Assign them a mentor or a revision track.
                </p>
                <button
                  type="button"
                  className="mt-2.5 inline-flex h-8 items-center gap-1 rounded-lg bg-[#92400e] px-2.5 text-[11px] font-semibold text-white"
                >
                  <Icon name="users" className="h-3 w-3" /> Assign mentor
                </button>
              </div>
            </div>
          </Panel>

          <Panel>
            <SectionHeading title="Bulk actions" className="mb-2" />
            <div className="space-y-2">
              {["Message selected students", "Export placement-ready list", "Tag by department"].map((action) => (
                <button
                  key={action}
                  type="button"
                  className="flex w-full items-center justify-between rounded-lg border border-line-soft px-3 py-2 text-left text-[11.5px] font-medium text-ink transition hover:bg-mist"
                >
                  {action}
                  <Icon name="chevronRight" className="h-3.5 w-3.5 text-muted" />
                </button>
              ))}
            </div>
            <Badge tone="grey" className="mt-2.5">
              Select rows to enable
            </Badge>
          </Panel>
        </div>
      </section>
    </>
  );
}
