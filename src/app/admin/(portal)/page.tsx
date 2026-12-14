import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel, StatCard, Table } from "@/components/app/ui";
import { requireAdminPage } from "@/lib/admin/page";
import { getAdminOverview } from "@/lib/admin/overview";

export const dynamic = "force-dynamic";

function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export default async function AdminDashboardPage() {
  const session = await requireAdminPage();
  const overview = await getAdminOverview(session);
  const trendMax = Math.max(
    1,
    ...overview.trend.map((point) => point.colleges + point.students + point.staff),
  );

  return (
    <>
      <PageHeader
        eyebrow={overview.kind === "SUPER" ? "Platform overview" : "College overview"}
        title={overview.kind === "SUPER" ? "Platform administration" : overview.college.name}
        description={
          overview.kind === "SUPER"
            ? "Live figures from the database: colleges, accounts and administrative activity."
            : `${overview.college.code ?? "No College ID issued yet"} · every figure is scoped to your college.`
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        {overview.cards.map((card) => (
          <StatCard key={card.label} label={card.label} value={card.value} hint={card.hint} tone={card.tone} />
        ))}
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <SectionHeading
            title="Registration trend"
            description={
              overview.kind === "SUPER"
                ? "Colleges, students and staff created in the last 14 days."
                : "Students added to your college in the last 14 days."
            }
          />
          <div className="mt-4 flex h-[132px] items-end gap-[3px]" role="img" aria-label="Registration trend, last 14 days">
            {overview.trend.map((point) => {
              const total = point.colleges + point.students + point.staff;
              const height = Math.round((total / trendMax) * 100);
              return (
                <div key={point.day} className="flex h-full flex-1 flex-col justify-end">
                  <div
                    className="w-full rounded-t-[3px] bg-teal"
                    style={{ height: `${Math.max(total === 0 ? 2 : height, 2)}%` }}
                    title={`${shortDay(point.day)}: ${point.colleges} colleges, ${point.students} students, ${point.staff} staff`}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-[10.5px] text-slate-ink">
            <span>{shortDay(overview.trend[0]?.day ?? "")}</span>
            <span>Today</span>
          </div>
          <p className="mt-2 text-[11.5px] text-slate-ink">
            Colleges {overview.trend.reduce((sum, point) => sum + point.colleges, 0)} · Students{" "}
            {overview.trend.reduce((sum, point) => sum + point.students, 0)} · Staff{" "}
            {overview.trend.reduce((sum, point) => sum + point.staff, 0)}
          </p>
        </Panel>

        <Panel>
          <SectionHeading
            title="Security alerts"
            description="Recent failures and high-risk events."
            action={
              <Link href="/admin/security" className="text-[11.5px] font-semibold text-teal-deep hover:underline">
                Security
              </Link>
            }
          />
          <ul className="mt-3 space-y-2.5">
            {overview.alerts.length === 0 ? (
              <li className="text-[12px] text-slate-ink">No security events recorded.</li>
            ) : (
              overview.alerts.map((alert) => (
                <li key={alert.id} className="border-l-2 border-danger/40 pl-3">
                  <p className="text-[11.5px] font-semibold text-ink">{alert.action}</p>
                  <p className="text-[10.5px] text-slate-ink">
                    {alert.actorEmail ?? "unauthenticated"} ·{" "}
                    {new Date(alert.createdAt).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  {alert.detail ? <p className="text-[10.5px] text-muted">{alert.detail}</p> : null}
                </li>
              ))
            )}
          </ul>
        </Panel>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel padded={false} className="overflow-hidden">
          <div className="px-5 pt-5">
            <SectionHeading
              title={overview.kind === "SUPER" ? "Pending college approvals" : "Pending student verification"}
              description={
                overview.kind === "SUPER"
                  ? "Newest registrations waiting for a decision."
                  : "Student ID checks waiting for your decision."
              }
              action={
                <Link
                  href={overview.kind === "SUPER" ? "/admin/colleges/pending" : "/admin/verifications"}
                  className="text-[11.5px] font-semibold text-teal-deep hover:underline"
                >
                  Open queue
                </Link>
              }
            />
          </div>
          <div className="mt-3">
            {overview.pending.length === 0 ? (
              <div className="px-5 pb-5">
                <EmptyState
                  icon="checkCircle"
                  title="Nothing waiting"
                  description="There are no pending decisions right now."
                />
              </div>
            ) : overview.kind === "SUPER" ? (
              <Table
                caption="Colleges waiting for approval"
                head={["College", "Location", "Registered", "Status"]}
                rows={overview.pending.map((college) => [
                  <Link
                    key={college.id}
                    href={`/admin/colleges/${college.id}`}
                    className="text-[12.5px] font-semibold text-ink hover:text-teal-deep"
                  >
                    {college.name}
                  </Link>,
                  <span key={`${college.id}-loc`} className="text-[12px] text-slate-ink">
                    {[college.city, college.state].filter(Boolean).join(", ") || "—"}
                  </span>,
                  <span key={`${college.id}-date`} className="text-[12px] text-slate-ink">
                    {new Date(college.createdAt).toLocaleDateString("en-GB")}
                  </span>,
                  <Badge key={`${college.id}-badge`} tone="amber">
                    Pending
                  </Badge>,
                ])}
              />
            ) : (
              <Table
                caption="Students waiting for verification"
                head={["Student", "Student ID", "Registered", "Review"]}
                rows={overview.pending.map((student) => [
                  <span key={student.userId} className="text-[12.5px] font-semibold text-ink">
                    {student.fullName}
                  </span>,
                  <span key={`${student.userId}-id`} className="font-mono text-[11.5px] text-slate-ink">
                    {student.rollNumber}
                  </span>,
                  <span key={`${student.userId}-date`} className="text-[12px] text-slate-ink">
                    {new Date(student.createdAt).toLocaleDateString("en-GB")}
                  </span>,
                  <Link
                    key={`${student.userId}-link`}
                    href="/admin/verifications"
                    className="text-[12px] font-semibold text-teal-deep hover:underline"
                  >
                    Review
                  </Link>,
                ])}
              />
            )}
          </div>
        </Panel>

        <Panel>
          <SectionHeading
            title="Recent admin actions"
            description="Who changed what, newest first."
            action={
              <Link href="/admin/audit" className="text-[11.5px] font-semibold text-teal-deep hover:underline">
                Audit log
              </Link>
            }
          />
          <ul className="mt-3 space-y-2.5">
            {overview.actions.length === 0 ? (
              <li className="text-[12px] text-slate-ink">No administrative actions recorded.</li>
            ) : (
              overview.actions.map((action) => (
                <li key={action.id} className="border-l-2 border-line pl-3">
                  <p className="text-[11.5px] font-semibold text-ink">{action.action}</p>
                  <p className="text-[10.5px] text-slate-ink">
                    {action.actorEmail ?? "system"} ·{" "}
                    {new Date(action.createdAt).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  {action.detail ? <p className="text-[10.5px] text-muted">{action.detail}</p> : null}
                </li>
              ))
            )}
          </ul>
        </Panel>
      </section>
    </>
  );
}
