import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel, PanelHeader, Table } from "@/components/app/ui";
import { CollegeDecision, ReissueCode } from "@/components/admin/admin-actions";
import { CollegeProfileForm } from "@/components/admin/admin-forms";
import { getAdminCollege } from "@/lib/admin/colleges";
import { requireAdminPage } from "@/lib/admin/page";
import { isSuperAdmin } from "@/lib/admin/policy";
import { ApiError } from "@/lib/http";

export const metadata: Metadata = { title: "College details" };
export const dynamic = "force-dynamic";

const statusTone: Record<string, "green" | "amber" | "red" | "grey"> = {
  ACTIVE: "green",
  PENDING: "amber",
  SUSPENDED: "red",
  REJECTED: "grey",
};

export default async function AdminCollegeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminPage();
  const { id } = await params;

  const college = await getAdminCollege(session, id).catch((error: unknown) => {
    if (error instanceof ApiError) notFound();
    throw error;
  });

  const superAdmin = isSuperAdmin(session.role);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[12px] text-slate-ink">
        <Link href="/admin/colleges" className="font-semibold text-teal-deep hover:underline">
          Colleges
        </Link>
        <span aria-hidden="true">/</span>
        <span>{college.name}</span>
      </div>

      <PageHeader
        eyebrow="College"
        title={college.name}
        description={`${college.collegeType ?? "College"} · ${[college.city, college.state].filter(Boolean).join(", ") || "Location not set"}`}
        actions={<Badge tone={statusTone[college.status] ?? "grey"}>{college.status}</Badge>}
      />

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader title="College profile" description="Corrections are recorded in the audit log." />
          <div className="mt-4">
            <CollegeProfileForm
              college={{
                id: college.id,
                name: college.name,
                city: college.city,
                state: college.state,
                address: college.address,
                pincode: college.pincode,
                phone: college.phone,
                website: college.website,
                officialEmail: college.officialEmail,
                contactPerson: college.contactPerson,
                contactDesignation: college.contactDesignation,
              }}
              canEditOfficialEmail={superAdmin}
            />
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Verification" description="College ID and platform decisions" />
            <dl className="mt-3 space-y-2 text-[12.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-ink">College ID</dt>
                <dd className="font-mono font-semibold text-ink">{college.code ?? "Not issued"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-ink">Registered</dt>
                <dd className="text-ink">{new Date(college.createdAt).toLocaleDateString("en-GB")}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-ink">Approved</dt>
                <dd className="text-ink">
                  {college.approvedAt ? new Date(college.approvedAt).toLocaleDateString("en-GB") : "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-ink">Students</dt>
                <dd className="tabular text-ink">
                  {college.students} ({college.pendingStudents} pending)
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-ink">Staff</dt>
                <dd className="tabular text-ink">{college.staff}</dd>
              </div>
            </dl>

            {superAdmin ? (
              <div className="mt-4 space-y-3 border-t border-line-soft pt-4">
                <div className="flex justify-end">
                  <CollegeDecision collegeId={college.id} status={college.status} />
                </div>
                {college.status === "ACTIVE" ? <ReissueCode collegeId={college.id} /> : null}
              </div>
            ) : null}
          </Panel>

          <Panel>
            <PanelHeader title="College administrators" description="People who can open this portal for the college." />
            {college.admins.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon="idCard"
                  title="No staff yet"
                  description="Invite a college admin from the Administrators page."
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-line-soft">
                {college.admins.map((admin) => (
                  <li key={admin.userId} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-ink">{admin.fullName}</p>
                      <p className="truncate text-[11px] text-slate-ink">
                        {admin.email} · {admin.staffId}
                      </p>
                    </div>
                    <Badge tone={admin.status === "ACTIVE" ? "green" : "grey"}>{admin.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </section>

      <section className="mt-6">
        <Panel padded={false} className="overflow-hidden">
          <div className="px-5 pt-5">
            <PanelHeader title="College audit trail" description="The last 15 actions recorded against this college." />
          </div>
          <div className="mt-3">
            {college.recentAudit.length === 0 ? (
              <p className="px-5 pb-5 text-[12.5px] text-slate-ink">No audit entries for this college yet.</p>
            ) : (
              <Table
                caption="Recent college audit entries"
                head={["Action", "Actor", "Detail", "When"]}
                rows={college.recentAudit.map((row) => [
                  <span key={`${row.id}-action`} className="text-[12px] font-semibold text-ink">
                    {row.action}
                  </span>,
                  <span key={`${row.id}-actor`} className="text-[11.5px] text-slate-ink">
                    {row.actorEmail ?? "system"}
                  </span>,
                  <span key={`${row.id}-detail`} className="text-[11.5px] text-slate-ink">
                    {row.detail ?? "—"}
                  </span>,
                  <span key={`${row.id}-when`} className="text-[11.5px] text-slate-ink">
                    {new Date(row.createdAt).toLocaleString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>,
                ])}
              />
            )}
          </div>
        </Panel>
      </section>
    </>
  );
}
