import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, StatCard, StatusPill } from "@/components/app/ui";
import { verificationQueue } from "@/lib/app-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Verifications" };
export const dynamic = "force-dynamic";

export default async function CollegeVerificationsPage() {
  const viewer = await requireStaff();

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Verifications"
        description="Confirm that each student really belongs to your college before they reach employers."
        initials={viewer.initials}
        actions={<Badge tone="amber">3 waiting</Badge>}
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Pending" value="3" icon="clock" tone="amber" hint="oldest 1 day" />
        <StatCard label="Approved this week" value="21" icon="checkCircle" hint="by 2 staff" />
        <StatCard label="Rejected" value="2" icon="alert" tone="ink" hint="invalid documents" />
        <StatCard label="Avg. decision time" value="6h" icon="trending" tone="blue" hint="target under 12h" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          <SectionHeading
            title="Queue"
            description="Oldest requests first — students cannot apply until you decide"
          />

          {verificationQueue.map((student) => (
            <article key={student.roll} className="app-card p-4">
              <div className="flex flex-wrap items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-tint text-[13px] font-bold text-teal-deep">
                  {student.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[13.5px] font-bold text-ink">{student.name}</h2>
                    <StatusPill status={student.status} />
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-slate-ink">
                    {student.roll} · {student.course}
                  </p>
                  <p className="text-[11.5px] text-slate-ink">{student.dept}</p>
                </div>
                <span className="text-[10.5px] text-muted">Submitted {student.submitted}</span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-ink ring-1 ring-line">
                  <Icon name="idCard" className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-semibold text-ink">{student.document}</p>
                  <p className="text-[10.5px] text-slate-ink">Uploaded as PDF · 240 KB</p>
                </div>
                <button
                  type="button"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[11px] font-semibold text-ink transition hover:bg-mist"
                >
                  <Icon name="search" className="h-3 w-3" /> View ID
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                <p className="text-[10.5px] text-slate-ink">
                  Matches the college enrolment list · no duplicate account found
                </p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-semibold text-slate-ink transition hover:border-danger/40 hover:text-danger"
                  >
                    <Icon name="x" className="h-3 w-3" /> Reject
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-teal px-3 text-[11.5px] font-semibold text-white transition hover:bg-teal-deep"
                  >
                    <Icon name="check" className="h-3 w-3" /> Approve
                  </button>
                </div>
              </div>
            </article>
          ))}

          {verificationQueue.length === 0 ? (
            <Panel>
              <div className="py-6 text-center">
                <p className="text-[12.5px] font-semibold text-ink">Queue is clear</p>
                <p className="mt-1 text-[11.5px] text-slate-ink">New requests appear here automatically.</p>
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="How verification works" icon="shield" />
            <ol className="mt-3 space-y-3">
              {[
                { title: "Student submits an ID", body: "College ID card or admission receipt." },
                { title: "Desk checks the record", body: "Name, roll number and department must match." },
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
                <p className="text-[12px] font-semibold text-[#92400e]">One request needs a second look</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#92400e]/80">
                  The uploaded ID for Karan Bose is blurry. Ask for a clearer photo before approving.
                </p>
                <button
                  type="button"
                  className="mt-2.5 inline-flex h-8 items-center rounded-lg bg-[#92400e] px-2.5 text-[11px] font-semibold text-white"
                >
                  Request new photo
                </button>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Recently decided" icon="checkCircle" />
            <ul className="mt-3 divide-y divide-line-soft">
              {[
                { name: "Sneha Roy", result: "Approved", when: "Today" },
                { name: "Aditya Ghosh", result: "Approved", when: "Yesterday" },
                { name: "Nikhil Jain", result: "Rejected", when: "Yesterday" },
              ].map((row) => (
                <li key={row.name} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-ink">{row.name}</p>
                    <p className="text-[10.5px] text-slate-ink">{row.when}</p>
                  </div>
                  <Badge tone={row.result === "Approved" ? "green" : "red"}>{row.result}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </section>
    </>
  );
}
