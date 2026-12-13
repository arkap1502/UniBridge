import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { ExportStudentsButton } from "@/components/app/college-students";
import { Icon } from "@/components/app/icons";
import { ActionLink, EmptyState, Panel, PanelHeader, Progress, StatCard, StatusPill, Table } from "@/components/app/ui";
import { ACADEMIC_ROLES } from "@/lib/college/access";
import { listCollegeStudents } from "@/lib/college/students";
import { collegeStudentQuerySchema, type CollegeStudentQuery } from "@/lib/validation/college";
import { requireCollegeRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Students" };
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const STATUS_TABS = [
  { label: "All statuses", value: undefined },
  { label: "Placement ready", value: "PLACEMENT_READY" },
  { label: "On track", value: "ON_TRACK" },
  { label: "Needs help", value: "NEEDS_HELP" },
  { label: "Pending", value: "PENDING" },
] as const;

function studentsHref(params: {
  q?: string;
  department?: string;
  status?: string;
  page?: number;
}): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.department) search.set("department", params.department);
  if (params.status) search.set("status", params.status);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return query ? `/college/students?${query}` : "/college/students";
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function CollegeStudentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const viewer = await requireCollegeRole(ACADEMIC_ROLES);
  const raw = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const parsed = collegeStudentQuerySchema.safeParse(flat);
  const filters: CollegeStudentQuery = parsed.success ? parsed.data : {};

  const { rows, summary, page, pageSize, total, hasMore } = await listCollegeStudents(
    viewer.context.college?.id ?? "",
    filters,
  );

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);
  const maxDepartment = summary.departments.reduce(
    (max, item) => Math.max(max, item.students),
    1,
  );
  const filtered = Boolean(filters.q || filters.department || filters.status || filters.year);

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Students"
        description="Every student enrolled at your college, their practice score and placement readiness."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <ExportStudentsButton rows={rows} />
            <ActionLink href="/college/verifications" icon="checkCircle" tone="primary">
              Verifications
            </ActionLink>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Approved students"
          value={String(summary.approved)}
          icon="users"
          hint={`${summary.total} on the roster`}
        />
        <StatCard
          label="Placement ready"
          value={String(summary.placementReady)}
          icon="target"
          tone="blue"
          hint="averaging 80% or more"
        />
        <StatCard
          label="Needs help"
          value={String(summary.needsHelp)}
          icon="alert"
          tone="amber"
          hint="below 70% this month"
        />
        <StatCard
          label="Pending"
          value={String(summary.pending)}
          icon="clock"
          tone="ink"
          hint="waiting for verification"
        />
      </section>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <form
          action="/college/students"
          method="get"
          className="flex w-full max-w-[420px] items-center gap-2"
        >
          {filters.department ? (
            <input type="hidden" name="department" value={filters.department} />
          ) : null}
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <div className="relative flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              name="q"
              defaultValue={filters.q ?? ""}
              aria-label="Search students"
              placeholder="Search name, roll number or course"
              className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-[13px] outline-none transition placeholder:text-muted hover:border-[#cbd5e1] focus:border-teal focus:ring-4 focus:ring-teal/15"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-xl bg-ink px-3.5 text-[12px] font-semibold text-white transition hover:bg-ink-soft"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={studentsHref({ q: filters.q, status: filters.status })}
            aria-current={!filters.department ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              !filters.department ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-ink"
            }`}
          >
            All departments
            <span
              className={`rounded-full px-1.5 text-[10.5px] ${
                !filters.department ? "bg-white/15 text-white" : "bg-mist text-slate-ink"
              }`}
            >
              {summary.total}
            </span>
          </Link>
          {summary.departments.map((item) => {
            const active = filters.department === item.department;
            return (
              <Link
                key={item.department}
                href={studentsHref({
                  q: filters.q,
                  status: filters.status,
                  department: active ? undefined : item.department,
                })}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
                  active ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-ink"
                }`}
              >
                {item.department}
                <span
                  className={`rounded-full px-1.5 text-[10.5px] ${
                    active ? "bg-white/15 text-white" : "bg-mist text-slate-ink"
                  }`}
                >
                  {item.students}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="mt-3 flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => {
          const active = (filters.status ?? undefined) === tab.value;
          return (
            <Link
              key={tab.label}
              href={studentsHref({
                q: filters.q,
                department: filters.department,
                status: tab.value,
              })}
              aria-current={active ? "page" : undefined}
              className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                active
                  ? "bg-teal-tint text-teal-deep"
                  : "text-slate-ink hover:bg-mist hover:text-ink"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
        {filtered ? (
          <Link
            href="/college/students"
            className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-ink hover:text-ink"
          >
            <Icon name="x" className="h-3 w-3" /> Clear filters
          </Link>
        ) : null}
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_280px]">
        <Panel padded={false}>
          <div className="flex items-center justify-between px-5 pt-4 pb-3">
            <SectionHeading
              title="Roster"
              description={filtered ? "Matching your filters" : "Sorted by name"}
              className="mb-0"
            />
            <span className="text-[11.5px] font-medium text-slate-ink">{total} students</span>
          </div>

          {rows.length === 0 ? (
            <div className="px-5 pb-5">
              <EmptyState
                icon="users"
                title={filtered ? "No students match those filters" : "No students yet"}
                description={
                  filtered
                    ? "Try a different name, department or status."
                    : "Students appear here as soon as they register with your college ID and are verified."
                }
                action={
                  filtered ? (
                    <Link
                      href="/college/students"
                      className="inline-flex h-9 items-center rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                    >
                      Clear filters
                    </Link>
                  ) : (
                    <Link
                      href="/college/verifications"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                    >
                      <Icon name="checkCircle" className="h-3.5 w-3.5" /> Open verifications
                    </Link>
                  )
                }
              />
            </div>
          ) : (
            <>
              <Table
                caption="Students at your college"
                head={["Student", "Department", "Score", "Streak", "Status", ""]}
                rows={rows.map((student) => [
                  <div key={`${student.userId}-who`} className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-tint text-[10.5px] font-bold text-teal-deep">
                      {initialsOf(student.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-ink">
                        {student.fullName}
                      </p>
                      <p className="text-[10.5px] text-slate-ink">{student.rollNumber}</p>
                    </div>
                  </div>,
                  <div key={`${student.userId}-dept`}>
                    <p className="text-[12px] font-medium text-ink">
                      {student.department ?? "—"}
                    </p>
                    <p className="text-[10.5px] text-slate-ink">{student.course ?? "Course not set"}</p>
                  </div>,
                  <div key={`${student.userId}-score`} className="w-[86px]">
                    <div className="flex items-baseline justify-between">
                      <span className="tabular text-[12px] font-semibold text-ink">
                        {student.averageScore === null ? "—" : `${student.averageScore}%`}
                      </span>
                    </div>
                    <Progress
                      value={student.averageScore ?? 0}
                      height="h-1"
                      className="mt-1"
                      tone={student.status === "NEEDS_HELP" ? "amber" : "teal"}
                    />
                  </div>,
                  <span
                    key={`${student.userId}-streak`}
                    className="tabular text-[12px] text-slate-ink"
                  >
                    {student.streakDays} d
                  </span>,
                  <StatusPill key={`${student.userId}-status`} status={student.status} />,
                  <Link
                    key={`${student.userId}-view`}
                    href={`/college/students/${student.userId}`}
                    className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-slate-ink transition hover:bg-mist hover:text-ink"
                  >
                    View
                  </Link>,
                ])}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-3">
                <p className="text-[11.5px] text-slate-ink">
                  Showing {rangeStart}–{rangeEnd} of {total} students
                </p>
                <div className="flex items-center gap-1">
                  {page > 1 ? (
                    <Link
                      href={studentsHref({
                        q: filters.q,
                        department: filters.department,
                        status: filters.status,
                        page: page - 1,
                      })}
                      aria-label="Previous page"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink hover:bg-mist"
                    >
                      <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" />
                    </Link>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted opacity-50">
                      <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" />
                    </span>
                  )}
                  <span className="rounded-lg bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">
                    {page}
                  </span>
                  {hasMore ? (
                    <Link
                      href={studentsHref({
                        q: filters.q,
                        department: filters.department,
                        status: filters.status,
                        page: page + 1,
                      })}
                      aria-label="Next page"
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-ink hover:bg-mist"
                    >
                      <Icon name="chevronRight" className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted opacity-50">
                      <Icon name="chevronRight" className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel>
            <SectionHeading title="Department spread" className="mb-3" />
            {summary.departments.length === 0 ? (
              <p className="text-[11.5px] text-slate-ink">No departments recorded yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {summary.departments.slice(0, 6).map((dept) => (
                  <li key={dept.department}>
                    <div className="flex items-baseline justify-between text-[11.5px]">
                      <Link
                        href={studentsHref({
                          q: filters.q,
                          status: filters.status,
                          department: dept.department,
                        })}
                        className="font-medium text-ink hover:text-teal-deep"
                      >
                        {dept.department}
                      </Link>
                      <span className="tabular text-slate-ink">{dept.students}</span>
                    </div>
                    <Progress
                      value={(dept.students / maxDepartment) * 100}
                      height="h-1.5"
                      className="mt-1"
                      tone="teal"
                    />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel className="bg-amber-tint/60">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#b45309]">
                <Icon name="alert" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-[#92400e]">
                  {summary.needsHelp} student{summary.needsHelp === 1 ? "" : "s"} need support
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#92400e]/80">
                  Scores below 70% this month. Review their practice history and skill gaps.
                </p>
                <Link
                  href={studentsHref({ status: "NEEDS_HELP" })}
                  className="mt-2.5 inline-flex h-8 items-center gap-1 rounded-lg bg-[#92400e] px-2.5 text-[11px] font-semibold text-white"
                >
                  <Icon name="users" className="h-3 w-3" /> Review them
                </Link>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Verification" icon="shield" />
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
              {summary.pending === 0
                ? "Every student on the roster has been verified."
                : `${summary.pending} student${summary.pending === 1 ? " is" : "s are"} waiting for the desk to confirm their enrolment.`}
            </p>
            <ActionLink href="/college/verifications" icon="checkCircle" tone="quiet">
              Open queue
            </ActionLink>
          </Panel>
        </div>
      </section>
    </>
  );
}
