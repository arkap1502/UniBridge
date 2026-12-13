import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { StudentVerificationActions } from "@/components/app/college-students";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress, StatCard, StatusPill, Table } from "@/components/app/ui";
import { ACADEMIC_ROLES } from "@/lib/college/access";
import { getCollegeStudent } from "@/lib/college/students";
import { ApiError } from "@/lib/http";
import { requireCollegeRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Student profile" };
export const dynamic = "force-dynamic";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function CollegeStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const viewer = await requireCollegeRole(ACADEMIC_ROLES);
  const { id } = await params;

  const student = await getCollegeStudent(viewer.context.college?.id ?? "", id).catch(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound();
      throw error;
    },
  );

  const canDecide = (ACADEMIC_ROLES as readonly string[]).includes(viewer.context.user.role);
  const applicationRows = [
    { label: "Applications", value: student.applications.total, tone: "grey" as const },
    { label: "Shortlisted", value: student.applications.shortlisted, tone: "blue" as const },
    { label: "Interview", value: student.applications.interview, tone: "amber" as const },
    { label: "Offers", value: student.applications.offered, tone: "green" as const },
  ];

  return (
    <>
      <Link
        href="/college/students"
        className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-ink transition hover:text-ink"
      >
        <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" /> All students
      </Link>

      <div className="mt-3">
        <PageHeader
          eyebrow={student.department ?? "Student"}
          title={student.fullName}
          description={`${student.rollNumber} · ${student.course ?? "Course not set"}${student.graduationYear ? ` · Class of ${student.graduationYear}` : ""}`}
          initials={initialsOf(student.fullName)}
          actions={<StatusPill status={student.status} />}
        />
      </div>

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Average score"
          value={student.averageScore === null ? "—" : `${student.averageScore}%`}
          icon="target"
          tone={student.status === "NEEDS_HELP" ? "amber" : "teal"}
          hint="last 30 days"
        />
        <StatCard
          label="Streak"
          value={`${student.streakDays} d`}
          icon="flame"
          tone="blue"
          hint="consecutive test days"
        />
        <StatCard
          label="Applications"
          value={String(student.applications.total)}
          icon="briefcase"
          hint={`${student.applications.offered} offer${student.applications.offered === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Resume"
          value={student.resume.hasResume ? "Ready" : "Missing"}
          icon="resume"
          tone="ink"
          hint={student.resume.hasResume ? `${student.resume.skills} skills listed` : "not started"}
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Verification" icon="shield" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-ink">
                  {student.approved ? "Verified by your college" : "Waiting for verification"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-ink">
                  {student.approved
                    ? "Jobs, applications and the library are open to this student."
                    : "The student cannot apply to drives until you approve their enrolment."}
                </p>
              </div>
              <Badge tone={student.approved ? "green" : "amber"}>
                {student.approved ? "Approved" : "Pending"}
              </Badge>
            </div>
            <div className="mt-3">
              <StudentVerificationActions
                studentId={student.userId}
                approved={student.approved}
                canDecide={canDecide}
              />
            </div>
          </Panel>

          <Panel padded={false}>
            <div className="px-5 pt-4 pb-3">
              <SectionHeading
                title="Recent daily tests"
                description="Newest first · the last eight submitted attempts"
                className="mb-0"
              />
            </div>
            {student.recentTests.length === 0 ? (
              <p className="px-5 pb-5 text-[11.5px] text-slate-ink">
                This student has not submitted a daily test yet.
              </p>
            ) : (
              <Table
                caption={`Daily tests for ${student.fullName}`}
                head={["Date", "Score", ""]}
                rows={student.recentTests.map((attempt) => [
                  <span key={`${attempt.id}-date`} className="text-[12px] text-ink">
                    {attempt.label}
                  </span>,
                  <span
                    key={`${attempt.id}-score`}
                    className="tabular text-[12px] font-semibold text-ink"
                  >
                    {attempt.percentage === null ? "—" : `${attempt.percentage}%`}
                  </span>,
                  <div key={`${attempt.id}-bar`} className="w-[120px]">
                    <Progress
                      value={attempt.percentage ?? 0}
                      height="h-1.5"
                      tone={(attempt.percentage ?? 0) < 70 ? "amber" : "teal"}
                    />
                  </div>,
                ])}
              />
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Contact" icon="idCard" />
            <dl className="mt-3 space-y-2 text-[11.5px]">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-ink">Email</dt>
                <dd className="max-w-[180px] truncate text-right font-medium text-ink">
                  {student.email}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-ink">Phone</dt>
                <dd className="text-right font-medium text-ink">{student.phone ?? "—"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-ink">Domain</dt>
                <dd className="text-right font-medium text-ink">{student.domain ?? "—"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-ink">Joined</dt>
                <dd className="text-right font-medium text-ink">{student.joinedOn}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-ink">Admission year</dt>
                <dd className="text-right font-medium text-ink">{student.admissionYear ?? "—"}</dd>
              </div>
            </dl>
          </Panel>

          <Panel>
            <PanelHeader title="Placements" icon="briefcase" />
            <ul className="mt-3 space-y-2">
              {applicationRows.map((row) => (
                <li
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-line-soft px-3 py-2"
                >
                  <span className="text-[11.5px] text-slate-ink">{row.label}</span>
                  <Badge tone={row.tone}>{row.value}</Badge>
                </li>
              ))}
            </ul>
            {student.applications.total === 0 ? (
              <p className="mt-3 text-[11px] leading-relaxed text-slate-ink">
                No applications yet. Publish a drive that matches this student&apos;s domain.
              </p>
            ) : null}
          </Panel>
        </div>
      </section>
    </>
  );
}
