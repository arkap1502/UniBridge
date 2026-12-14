import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, Panel, PanelHeader } from "@/components/app/ui";
import { AccountActions } from "@/components/admin/admin-actions";
import { getAdminAccount } from "@/lib/admin/accounts";
import { requireAdminPage } from "@/lib/admin/page";
import {
  accountActionBlock,
  assignableRoles,
  type AdminActor,
} from "@/lib/admin/policy";
import { ApiError } from "@/lib/http";

export const metadata: Metadata = { title: "Account details" };
export const dynamic = "force-dynamic";

export default async function AdminAccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAdminPage();
  const { id } = await params;
  const account = await getAdminAccount(session, id).catch((error: unknown) => {
    if (error instanceof ApiError) notFound();
    throw error;
  });

  const actor: AdminActor = { userId: session.userId, role: session.role, collegeId: session.collegeId };
  const target = {
    userId: account.userId,
    role: account.role,
    collegeId: account.collegeId,
    isStudent: account.isStudent,
  };
  const canManage = accountActionBlock(actor, target, "SUSPEND") === null;
  const canChangeRole = !account.isStudent && accountActionBlock(actor, target, "CHANGE_ROLE") === null;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[12px] text-slate-ink">
        <Link href="/admin/accounts" className="font-semibold text-teal-deep hover:underline">
          Accounts
        </Link>
        <span aria-hidden="true">/</span>
        <span>{account.fullName}</span>
      </div>

      <PageHeader
        eyebrow="Account"
        title={account.fullName}
        description={`${account.email} · ${account.role.replace(/_/g, " ")}`}
        actions={
          <Badge tone={account.status === "ACTIVE" ? "green" : account.status === "SUSPENDED" ? "red" : "amber"}>
            {account.status}
          </Badge>
        }
      />

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <PanelHeader title="Account details" description="No password hash or token is ever sent to a browser." />
          <dl className="mt-4 grid gap-3 text-[12.5px] sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">
                {account.isStudent ? "Student ID" : "Staff ID"}
              </dt>
              <dd className="mt-0.5 font-mono text-ink">{account.memberId ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">College</dt>
              <dd className="mt-0.5 text-ink">{account.collegeName ?? "Platform team"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Email verified</dt>
              <dd className="mt-0.5 text-ink">{account.emailVerified ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Two-step sign-in</dt>
              <dd className="mt-0.5 text-ink">{account.mfaEnabled ? "On" : "Off"}</dd>
            </div>
            {account.isStudent ? (
              <>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Verification</dt>
                  <dd className="mt-0.5 text-ink">{account.verifiedByCollege ? "Verified" : "Pending"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Department</dt>
                  <dd className="mt-0.5 text-ink">{account.department ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Course</dt>
                  <dd className="mt-0.5 text-ink">{account.course ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Graduation year</dt>
                  <dd className="mt-0.5 text-ink">{account.graduationYear ?? "—"}</dd>
                </div>
              </>
            ) : (
              <div>
                <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Designation</dt>
                <dd className="mt-0.5 text-ink">{account.designation ?? "—"}</dd>
              </div>
            )}
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Sessions</dt>
              <dd className="mt-0.5 text-ink">
                {account.activeSessions} active · {account.trustedDevices} remembered device(s)
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Last sign-in</dt>
              <dd className="mt-0.5 text-ink">
                {account.lastLoginAt ? new Date(account.lastLoginAt).toLocaleString("en-GB") : "Never"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">Created</dt>
              <dd className="mt-0.5 text-ink">{new Date(account.createdAt).toLocaleDateString("en-GB")}</dd>
            </div>
          </dl>
        </Panel>

        <Panel>
          <PanelHeader title="Manage account" description="Sensitive changes need a recent authenticator code." />
          <div className="mt-4">
            <AccountActions
              userId={account.userId}
              status={account.status}
              role={account.role}
              isStudent={account.isStudent}
              memberId={account.memberId}
              canManage={canManage}
              canChangeRole={canChangeRole}
              roleChoices={assignableRoles(session.role)}
            />
          </div>
        </Panel>
      </section>

      <section className="mt-6">
        <Panel>
          <PanelHeader title="Recent account activity" description="From the append-only audit log." />
          <ul className="mt-3 divide-y divide-line-soft">
            {account.recentActivity.length === 0 ? (
              <li className="py-2 text-[12.5px] text-slate-ink">No activity recorded for this account.</li>
            ) : (
              account.recentActivity.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-[12px] font-semibold text-ink">{row.action}</span>
                  <span className="text-[11px] text-slate-ink">
                    {row.outcome ?? "—"} · {new Date(row.createdAt).toLocaleString("en-GB")}
                  </span>
                </li>
              ))
            )}
          </ul>
        </Panel>
      </section>
    </>
  );
}
