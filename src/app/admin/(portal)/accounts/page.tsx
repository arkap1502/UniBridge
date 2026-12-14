import Link from "next/link";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel, StatCard, Table } from "@/components/app/ui";
import { AccountActions } from "@/components/admin/admin-actions";
import { listAdminAccounts } from "@/lib/admin/accounts";
import { requireAdminPage } from "@/lib/admin/page";
import {
  accountActionBlock,
  assignableRoles,
  isSuperAdmin,
  type AdminActor,
} from "@/lib/admin/policy";
import { adminAccountQuerySchema } from "@/lib/validation/admin";

export const metadata: Metadata = { title: "Accounts" };
export const dynamic = "force-dynamic";

export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const parsed = adminAccountQuerySchema.safeParse({
    q: typeof params.q === "string" ? params.q : undefined,
    role: typeof params.role === "string" ? params.role : undefined,
    status: typeof params.status === "string" ? params.status : undefined,
    collegeId: typeof params.collegeId === "string" ? params.collegeId : undefined,
    page: typeof params.page === "string" ? params.page : undefined,
  });
  const query = parsed.success ? parsed.data : {};
  const board = await listAdminAccounts(session, query);

  const actor: AdminActor = { userId: session.userId, role: session.role, collegeId: session.collegeId };
  const roleChoices = assignableRoles(session.role);
  const superAdmin = isSuperAdmin(session.role);

  return (
    <>
      <PageHeader
        eyebrow={superAdmin ? "Platform" : "My college"}
        title="Students and staff"
        description={
          superAdmin
            ? "Every student and staff account on the platform. Passwords and tokens are never shown."
            : "Accounts at your college only. Other colleges are not visible here."
        }
      />

      <section className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Accounts" value={String(board.summary.total)} tone="teal" />
        <StatCard label="Active" value={String(board.summary.active)} tone="blue" />
        <StatCard label="Suspended" value={String(board.summary.suspended)} tone="ink" />
        <StatCard label="Pending" value={String(board.summary.pending)} tone="amber" />
      </section>

      <form method="get" className="mt-5 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-3">
        <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Search
          <input
            name="q"
            defaultValue={query.q ?? ""}
            placeholder="Name, email, Student ID or Staff ID"
            maxLength={80}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink outline-none focus:border-teal"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Role
          <select
            name="role"
            defaultValue={query.role ?? ""}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="">All roles</option>
            <option value="STUDENT">Student</option>
            <option value="COLLEGE_ADMIN">College admin</option>
            <option value="FACULTY">Faculty</option>
            <option value="PLACEMENT">Placement</option>
            <option value="LIBRARIAN">Librarian</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Status
          <select
            name="status"
            defaultValue={query.status ?? ""}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="">All</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="PENDING">Pending</option>
          </select>
        </label>
        <button
          type="submit"
          className="h-10 rounded-xl bg-ink px-4 text-[12.5px] font-semibold text-white hover:bg-ink-soft"
        >
          Apply
        </button>
        <Link
          href="/admin/accounts"
          className="flex h-10 items-center rounded-xl border border-line px-3 text-[12.5px] font-semibold text-slate-ink"
        >
          Clear
        </Link>
      </form>

      <Panel padded={false} className="mt-4 overflow-hidden">
        {board.rows.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No accounts match" description="Change the filters to see more accounts." />
          </div>
        ) : (
          <Table
            caption="Student and staff accounts"
            head={["Person", "ID", "Role", "Status", "College", "Actions"]}
            rows={board.rows.map((row) => {
              const target = {
                userId: row.userId,
                role: row.role,
                collegeId: row.collegeId,
                isStudent: row.isStudent,
              };
              const canManage = accountActionBlock(actor, target, "SUSPEND") === null;
              const canChangeRole =
                !row.isStudent && accountActionBlock(actor, target, "CHANGE_ROLE") === null;

              return [
                <div key={`${row.userId}-person`} className="min-w-[180px]">
                  <Link
                    href={`/admin/accounts/${row.userId}`}
                    className="text-[12.5px] font-semibold text-ink hover:text-teal-deep"
                  >
                    {row.fullName}
                  </Link>
                  <p className="text-[10.5px] text-slate-ink">{row.email}</p>
                </div>,
                <span key={`${row.userId}-id`} className="font-mono text-[11.5px] text-ink">
                  {row.memberId ?? "—"}
                </span>,
                <span key={`${row.userId}-role`} className="text-[11.5px] text-slate-ink">
                  {row.role.replace(/_/g, " ")}
                  {row.isStudent ? "" : row.mfaEnabled ? " · MFA" : " · no MFA"}
                </span>,
                <Badge key={`${row.userId}-status`} tone={row.status === "ACTIVE" ? "green" : row.status === "SUSPENDED" ? "red" : "amber"}>
                  {row.status}
                </Badge>,
                <span key={`${row.userId}-college`} className="text-[11.5px] text-slate-ink">
                  {row.collegeName ?? "Platform"}
                </span>,
                <AccountActions
                  key={`${row.userId}-actions`}
                  userId={row.userId}
                  status={row.status}
                  role={row.role}
                  isStudent={row.isStudent}
                  memberId={row.memberId}
                  canManage={canManage}
                  canChangeRole={canChangeRole}
                  roleChoices={roleChoices}
                />,
              ];
            })}
          />
        )}
      </Panel>

      {board.page > 1 || board.hasMore ? (
        <div className="mt-4 flex items-center justify-between text-[12px] text-slate-ink">
          <span>Page {board.page}</span>
          <div className="flex gap-2">
            {board.page > 1 ? (
              <Link
                href={`/admin/accounts?page=${board.page - 1}`}
                className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-ink"
              >
                Previous
              </Link>
            ) : null}
            {board.hasMore ? (
              <Link
                href={`/admin/accounts?page=${board.page + 1}`}
                className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-ink"
              >
                Next
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
