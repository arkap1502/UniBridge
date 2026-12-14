import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel, PanelHeader, Table } from "@/components/app/ui";
import { InviteForm, RevokeInviteButton } from "@/components/admin/admin-forms";
import { listAdministrators } from "@/lib/admin/administrators";
import { requireAdminPage } from "@/lib/admin/page";
import { isSuperAdmin } from "@/lib/admin/policy";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Administrators" };
export const dynamic = "force-dynamic";

export default async function AdminAdministratorsPage() {
  const session = await requireAdminPage();
  const board = await listAdministrators(session);
  const superAdmin = isSuperAdmin(session.role);

  const colleges = superAdmin
    ? await prisma.college.findMany({
        where: { status: "ACTIVE" },
        orderBy: { name: "asc" },
        take: 200,
        select: { id: true, name: true },
      })
    : session.collegeId && session.collegeName
      ? [{ id: session.collegeId, name: session.collegeName }]
      : [];

  return (
    <>
      <PageHeader
        eyebrow="Access"
        title="Administrators"
        description={
          superAdmin
            ? "Super admins and college admins. New administrators join by a one-time invitation only."
            : "Administrators at your college. Every invitation is recorded."
        }
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Panel>
          <PanelHeader
            title="Invite an administrator"
            description="No password is chosen here. The invite link works once and expires in 72 hours."
          />
          <div className="mt-4">
            <InviteForm
              canInviteSuperAdmin={superAdmin}
              colleges={colleges}
              lockedCollegeId={superAdmin ? null : (session.collegeId ?? null)}
            />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Open invitations" description="Unused links that can still create an account." />
          {board.invites.length === 0 ? (
            <div className="mt-3">
              <EmptyState icon="idCard" title="No open invitations" />
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-line-soft">
              {board.invites.map((invite) => (
                <li key={invite.id} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-ink">{invite.email}</p>
                    <p className="text-[11px] text-slate-ink">
                      {invite.role === "PLATFORM_ADMIN" ? "Super admin" : `College admin${invite.collegeName ? ` · ${invite.collegeName}` : ""}`}
                      {" · "}expires {new Date(invite.expiresAt).toLocaleDateString("en-GB")}
                    </p>
                    <p className="text-[10.5px] text-muted">
                      invited by {invite.invitedByEmail ?? "system"}
                    </p>
                  </div>
                  <RevokeInviteButton inviteId={invite.id} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>

      <section className="mt-6">
        <Panel padded={false} className="overflow-hidden">
          <div className="px-5 pt-5">
            <PanelHeader title="Super admins" description="Platform-wide authority. Each must hold a second factor." />
          </div>
          <div className="mt-3">
            {board.superAdmins.length === 0 ? (
              <p className="px-5 pb-5 text-[12.5px] text-slate-ink">No super admin accounts found.</p>
            ) : (
              <Table
                caption="Super admin accounts"
                head={["Name", "Email", "Status", "MFA", "Last sign-in"]}
                rows={board.superAdmins.map((admin) => [
                  <span key={`${admin.userId}-name`} className="text-[12.5px] font-semibold text-ink">
                    {admin.fullName}
                  </span>,
                  <span key={`${admin.userId}-email`} className="text-[11.5px] text-slate-ink">
                    {admin.email}
                  </span>,
                  <Badge key={`${admin.userId}-status`} tone={admin.status === "ACTIVE" ? "green" : "red"}>
                    {admin.status}
                  </Badge>,
                  <span key={`${admin.userId}-mfa`} className="text-[11.5px] text-slate-ink">
                    {admin.mfaEnabled ? "On" : "Not set"}
                  </span>,
                  <span key={`${admin.userId}-last`} className="text-[11.5px] text-slate-ink">
                    {admin.lastLoginAt ? new Date(admin.lastLoginAt).toLocaleDateString("en-GB") : "Never"}
                  </span>,
                ])}
              />
            )}
          </div>
        </Panel>
      </section>

      <section className="mt-6">
        <Panel padded={false} className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
            <PanelHeader
              title={superAdmin ? "College admins" : "College admins at your college"}
              description="Suspending or changing a role is done from the account page."
            />
            <Link href="/admin/accounts?role=COLLEGE_ADMIN" className="text-[11.5px] font-semibold text-teal-deep hover:underline">
              Manage accounts
            </Link>
          </div>
          <div className="mt-3">
            {board.collegeAdmins.length === 0 ? (
              <p className="px-5 pb-5 text-[12.5px] text-slate-ink">No college admins yet.</p>
            ) : (
              <Table
                caption="College admin accounts"
                head={["Name", "Email", "College", "Status", "MFA", "Last sign-in"]}
                rows={board.collegeAdmins.map((admin) => [
                  <Link
                    key={`${admin.userId}-name`}
                    href={`/admin/accounts/${admin.userId}`}
                    className="text-[12.5px] font-semibold text-ink hover:text-teal-deep"
                  >
                    {admin.fullName}
                  </Link>,
                  <span key={`${admin.userId}-email`} className="text-[11.5px] text-slate-ink">
                    {admin.email}
                  </span>,
                  <span key={`${admin.userId}-college`} className="text-[11.5px] text-slate-ink">
                    {admin.collegeName ?? "—"}
                  </span>,
                  <Badge key={`${admin.userId}-status`} tone={admin.status === "ACTIVE" ? "green" : "red"}>
                    {admin.status}
                  </Badge>,
                  <span key={`${admin.userId}-mfa`} className="text-[11.5px] text-slate-ink">
                    {admin.mfaEnabled ? "On" : "Not set"}
                  </span>,
                  <span key={`${admin.userId}-last`} className="text-[11.5px] text-slate-ink">
                    {admin.lastLoginAt ? new Date(admin.lastLoginAt).toLocaleDateString("en-GB") : "Never"}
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
