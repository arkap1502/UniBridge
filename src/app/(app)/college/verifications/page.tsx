import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { StudentVerificationActions } from "@/components/app/college-students";
import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader, StatCard } from "@/components/app/ui";
import { ACADEMIC_ROLES } from "@/lib/college/access";
import { getVerificationBoard } from "@/lib/college/students";
import { requireCollegeRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Verifications" };
export const dynamic = "force-dynamic";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function CollegeVerificationsPage() {
  const viewer = await requireCollegeRole(ACADEMIC_ROLES);
  const { queue, summary } = await getVerificationBoard(viewer.context.college?.id ?? "");
  const canDecide = (ACADEMIC_ROLES as readonly string[]).includes(viewer.context.user.role);

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Verifications"
        description="Confirm that each student really belongs to your college before they reach employers."
        initials={viewer.initials}
        actions={
          <Badge tone={queue.length === 0 ? "green" : "amber"}>
            {queue.length === 0 ? "Queue clear" : `${queue.length} waiting`}
          </Badge>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Pending"
          value={String(summary.pending)}
          icon="clock"
          tone="amber"
          hint="oldest first"
        />
        <StatCard
          label="Approved students"
          value={String(summary.approved)}
          icon="checkCircle"
          hint={`of ${summary.total} on the roster`}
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
          tone="ink"
          hint="below 70% this month"
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          <SectionHeading
            title="Queue"
            description="Oldest requests first — students cannot apply until you decide"
          />

          {queue.length === 0 ? (
            <EmptyState
              icon="checkCircle"
              title="Queue is clear"
              description="New requests appear here automatically when a student registers with your college."
              action={
                <Link
                  href="/college/students"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                >
                  <Icon name="users" className="h-3.5 w-3.5" /> View the roster
                </Link>
              }
            />
          ) : (
            queue.map((student) => (
              <article key={student.userId} className="app-card p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-tint text-[13px] font-bold text-teal-deep">
                    {initialsOf(student.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[13.5px] font-bold text-ink">{student.fullName}</h2>
                      <Badge tone="amber">Pending</Badge>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-slate-ink">
                      {student.rollNumber} · {student.course ?? "Course not set"}
                    </p>
                    <p className="text-[11.5px] text-slate-ink">
                      {student.department ?? "Department not set"} · {student.email}
                    </p>
                  </div>
                  <span className="text-[10.5px] text-muted">Joined {student.joinedOn}</span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                  <Link
                    href={`/college/students/${student.userId}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[11px] font-semibold text-ink transition hover:bg-mist"
                  >
                    <Icon name="search" className="h-3 w-3" /> View profile
                  </Link>
                  <StudentVerificationActions
                    studentId={student.userId}
                    approved={student.approved}
                    canDecide={canDecide}
                    redirectTo="/college/verifications"
                  />
                </div>
              </article>
            ))
          )}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="How verification works" icon="shield" />
            <ol className="mt-3 space-y-3">
              {[
                { title: "Student registers", body: "Their name, roll number and department are recorded." },
                { title: "Desk checks the record", body: "Name, roll number and department must match enrolment." },
                { title: "You approve or reject", body: "The student is notified immediately." },
                { title: "Access unlocks", body: "Jobs, applications and library are enabled." },
              ].map((step, index) => (
                <li key={step.title} className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-tint text-[10px] font-bold text-teal-deep">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[11.5px] font-semibold text-ink">{step.title}</p>
                    <p className="text-[11px] text-slate-ink">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel className="bg-amber-tint/60">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#b45309]">
                <Icon name="alert" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] font-semibold text-[#92400e]">Check before approving</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#92400e]/80">
                  Approve only students whose roll number and department match your enrolment
                  list. A rejected student stays unverified and is asked for clearer proof.
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </section>
    </>
  );
}
