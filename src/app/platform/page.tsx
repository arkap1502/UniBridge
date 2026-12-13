import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Brand } from "@/components/brand";
import { PlatformSignOut, CollegeDecision } from "@/components/app/platform-actions";
import { Badge, Panel, StatCard, Table } from "@/components/app/ui";
import { getAuthContext } from "@/lib/auth/session";
import { getPlatformOverview, listPlatformAudit } from "@/lib/platform/colleges";

export const metadata: Metadata = { title: "Platform administration" };
export const dynamic = "force-dynamic";

const statusTone: Record<string, "green" | "amber" | "red" | "grey"> = {
  ACTIVE: "green",
  PENDING: "amber",
  SUSPENDED: "red",
  REJECTED: "grey",
};

export default async function PlatformPage() {
  const context = await getAuthContext();
  if (
    !context ||
    context.user.role !== "PLATFORM_ADMIN" ||
    context.user.status !== "ACTIVE" ||
    context.user.emailVerifiedAt === null
  ) {
    redirect("/platform/login");
  }

  const [overview, audit] = await Promise.all([getPlatformOverview(), listPlatformAudit(30)]);
  const pending = overview.colleges.filter((college) => college.status === "PENDING");

  return (
    <div className="min-h-dvh bg-mist">
      <header className="bg-ink">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Brand tone="light" />
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold text-white/70">
              Platform team
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11.5px] text-white/50">{context.user.email}</span>
            <PlatformSignOut />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-5 py-7 sm:px-8">
        <h1 className="text-[25px] font-bold tracking-tight text-ink">College administration</h1>
        <p className="mt-1 text-[13px] text-slate-ink">
          Review new colleges, issue College IDs and keep the platform audit trail.
        </p>

        <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard label="Colleges" value={String(overview.stats.colleges)} tone="teal" />
          <StatCard label="Pending" value={String(overview.stats.pending)} tone="amber" />
          <StatCard label="Active" value={String(overview.stats.active)} tone="blue" />
          <StatCard label="Suspended" value={String(overview.stats.suspended)} tone="ink" />
          <StatCard label="Students" value={String(overview.stats.students)} tone="teal" />
        </section>

        <section className="mt-6">
          <h2 className="mb-3 text-[15px] font-bold text-ink">Pending review</h2>
          <Panel padded={false} className="overflow-hidden">
            {pending.length === 0 ? (
              <p className="px-5 py-6 text-[12.5px] text-slate-ink">
                No colleges are waiting for review.
              </p>
            ) : (
              <Table
                caption="Colleges waiting for approval"
                head={["College", "Location", "Contact", "Registered", "Decision"]}
                rows={pending.map((college) => [
                  <div key={`${college.id}-name`} className="min-w-[180px]">
                    <p className="text-[12.5px] font-semibold text-ink">{college.name}</p>
                    <p className="text-[11px] text-slate-ink">{college.collegeType ?? "College"}</p>
                  </div>,
                  <span key={`${college.id}-loc`} className="text-[12px] text-slate-ink">
                    {[college.city, college.state].filter(Boolean).join(", ") || "—"}
                  </span>,
                  <div key={`${college.id}-contact`} className="text-[11.5px] text-slate-ink">
                    <p className="font-medium text-ink">{college.contactPerson ?? "—"}</p>
                    <p>{college.officialEmail ?? "—"}</p>
                  </div>,
                  <span key={`${college.id}-date`} className="text-[11.5px] text-slate-ink">
                    {new Date(college.createdAt).toLocaleDateString("en-GB")}
                  </span>,
                  <CollegeDecision key={`${college.id}-decision`} collegeId={college.id} status={college.status} />,
                ])}
              />
            )}
          </Panel>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <h2 className="mb-3 text-[15px] font-bold text-ink">All colleges</h2>
            <Panel padded={false} className="overflow-hidden">
              <Table
                caption="All colleges on the platform"
                head={["College", "College ID", "Status", "Students", ""]}
                rows={overview.colleges.map((college) => [
                  <div key={`${college.id}-name`} className="min-w-[170px]">
                    <p className="text-[12px] font-semibold text-ink">{college.name}</p>
                    <p className="text-[10.5px] text-slate-ink">
                      {[college.city, college.state].filter(Boolean).join(", ") || "—"}
                    </p>
                  </div>,
                  <span key={`${college.id}-code`} className="font-mono text-[11.5px] text-ink">
                    {college.code ?? "Not issued"}
                  </span>,
                  <Badge key={`${college.id}-status`} tone={statusTone[college.status] ?? "grey"}>
                    {college.status}
                  </Badge>,
                  <span key={`${college.id}-students`} className="tabular text-[12px] text-slate-ink">
                    {college.students}
                  </span>,
                  <CollegeDecision key={`${college.id}-decision`} collegeId={college.id} status={college.status} />,
                ])}
              />
            </Panel>
          </div>

          <div>
            <h2 className="mb-3 text-[15px] font-bold text-ink">Audit log</h2>
            <Panel>
              <ol className="space-y-2.5">
                {audit.length === 0 ? (
                  <li className="text-[11.5px] text-slate-ink">No audit entries yet.</li>
                ) : (
                  audit.map((row) => (
                    <li key={row.id} className="border-l-2 border-line pl-3">
                      <p className="text-[11.5px] font-semibold text-ink">{row.action}</p>
                      <p className="text-[10.5px] text-slate-ink">
                        {row.actorEmail ?? "system"} ·{" "}
                        {new Date(row.createdAt).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                      {row.detail ? <p className="text-[10.5px] text-muted">{row.detail}</p> : null}
                    </li>
                  ))
                )}
              </ol>
            </Panel>
          </div>
        </section>
      </main>
    </div>
  );
}
