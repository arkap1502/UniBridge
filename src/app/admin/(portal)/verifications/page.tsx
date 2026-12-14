import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { EmptyState, Panel, Table } from "@/components/app/ui";
import { VerificationDecision } from "@/components/admin/admin-actions";
import { requireAdminPage } from "@/lib/admin/page";
import { listAdminVerifications } from "@/lib/admin/verifications";

export const metadata: Metadata = { title: "Verifications" };
export const dynamic = "force-dynamic";

export default async function AdminVerificationsPage() {
  const session = await requireAdminPage();
  const rows = await listAdminVerifications(session);

  return (
    <>
      <PageHeader
        eyebrow="Student records"
        title="Student ID verification"
        description={
          session.collegeName
            ? `Pending checks at ${session.collegeName}. Approving opens jobs and the library for the student.`
            : "Pending checks across the platform."
        }
      />

      <Panel padded={false} className="mt-6 overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon="checkCircle"
              title="No pending verifications"
              description="New students who need their Student ID checked appear here."
            />
          </div>
        ) : (
          <Table
            caption="Students waiting for verification"
            head={["Student", "Student ID", "Course", "College", "Registered", "Decision"]}
            rows={rows.map((student) => [
              <div key={`${student.userId}-name`} className="min-w-[170px]">
                <p className="text-[12.5px] font-semibold text-ink">{student.fullName}</p>
                <p className="text-[10.5px] text-slate-ink">{student.email}</p>
              </div>,
              <span key={`${student.userId}-id`} className="font-mono text-[11.5px] text-ink">
                {student.rollNumber}
              </span>,
              <div key={`${student.userId}-course`} className="text-[11.5px] text-slate-ink">
                <p>{student.course ?? "—"}</p>
                <p>{student.department ?? "—"}</p>
              </div>,
              <span key={`${student.userId}-college`} className="text-[11.5px] text-slate-ink">
                {student.collegeName}
              </span>,
              <span key={`${student.userId}-date`} className="text-[11.5px] text-slate-ink">
                {new Date(student.createdAt).toLocaleDateString("en-GB")}
              </span>,
              <VerificationDecision key={`${student.userId}-decision`} studentId={student.userId} />,
            ])}
          />
        )}
      </Panel>
    </>
  );
}
