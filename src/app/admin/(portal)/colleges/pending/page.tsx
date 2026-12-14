import Link from "next/link";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { EmptyState, Panel, StatCard, Table } from "@/components/app/ui";
import { CollegeDecision } from "@/components/admin/admin-actions";
import { listAdminColleges } from "@/lib/admin/colleges";
import { requireSuperAdminPage } from "@/lib/admin/page";

export const metadata: Metadata = { title: "College approvals" };
export const dynamic = "force-dynamic";

export default async function PendingCollegesPage() {
  const session = await requireSuperAdminPage();
  const board = await listAdminColleges(session, { status: "PENDING" });

  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Pending college approvals"
        description="Approve to activate the college and issue its unique College ID."
      />

      <section className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Waiting" value={String(board.summary.pending)} tone="amber" />
        <StatCard label="Active" value={String(board.summary.active)} tone="teal" />
        <StatCard label="Suspended" value={String(board.summary.suspended)} tone="ink" />
      </section>

      <Panel padded={false} className="mt-4 overflow-hidden">
        {board.rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon="checkCircle"
              title="No colleges are waiting"
              description="New registrations appear here for review."
            />
          </div>
        ) : (
          <Table
            caption="Colleges waiting for a decision"
            head={["College", "Location", "Contact", "Registered", "Decision"]}
            rows={board.rows.map((college) => [
              <div key={`${college.id}-name`} className="min-w-[180px]">
                <Link
                  href={`/admin/colleges/${college.id}`}
                  className="text-[12.5px] font-semibold text-ink hover:text-teal-deep"
                >
                  {college.name}
                </Link>
                <p className="text-[10.5px] text-slate-ink">{college.collegeType ?? "College"}</p>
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
    </>
  );
}
