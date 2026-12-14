import Link from "next/link";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel, StatCard, Table } from "@/components/app/ui";
import { CollegeDecision } from "@/components/admin/admin-actions";
import { isSuperAdmin } from "@/lib/admin/policy";
import { listAdminColleges } from "@/lib/admin/colleges";
import { requireAdminPage } from "@/lib/admin/page";
import { adminCollegeQuerySchema } from "@/lib/validation/admin";

export const metadata: Metadata = { title: "Colleges" };
export const dynamic = "force-dynamic";

const statusTone: Record<string, "green" | "amber" | "red" | "grey"> = {
  ACTIVE: "green",
  PENDING: "amber",
  SUSPENDED: "red",
  REJECTED: "grey",
};

export default async function AdminCollegesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const parsed = adminCollegeQuerySchema.safeParse({
    q: typeof params.q === "string" ? params.q : undefined,
    status: typeof params.status === "string" ? params.status : undefined,
    page: typeof params.page === "string" ? params.page : undefined,
  });
  const query = parsed.success ? parsed.data : {};
  const board = await listAdminColleges(session, query);
  const canDecide = isSuperAdmin(session.role);

  return (
    <>
      <PageHeader
        eyebrow={canDecide ? "Platform" : "My college"}
        title={canDecide ? "College directory" : "My college"}
        description={
          canDecide
            ? "Every registered college, its verification state and its College ID."
            : "Your college profile, verification state and College ID."
        }
      />

      {canDecide ? (
        <section className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard label="Colleges" value={String(board.summary.total)} tone="teal" />
          <StatCard label="Pending" value={String(board.summary.pending)} tone="amber" />
          <StatCard label="Active" value={String(board.summary.active)} tone="blue" />
          <StatCard label="Suspended" value={String(board.summary.suspended)} tone="ink" />
          <StatCard label="Rejected" value={String(board.summary.rejected)} tone="ink" />
        </section>
      ) : null}

      <form method="get" className="mt-5 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-3">
        <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Search
          <input
            name="q"
            defaultValue={query.q ?? ""}
            placeholder="Name, College ID or city"
            maxLength={80}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink outline-none focus:border-teal"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Status
          <select
            name="status"
            defaultValue={query.status ?? ""}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </label>
        <button
          type="submit"
          className="h-10 rounded-xl bg-ink px-4 text-[12.5px] font-semibold text-white hover:bg-ink-soft"
        >
          Apply
        </button>
        <Link
          href="/admin/colleges"
          className="flex h-10 items-center rounded-xl border border-line px-3 text-[12.5px] font-semibold text-slate-ink"
        >
          Clear
        </Link>
      </form>

      <Panel padded={false} className="mt-4 overflow-hidden">
        {board.rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No colleges match"
              description="Change the filters, or wait for a new college to register."
            />
          </div>
        ) : (
          <Table
            caption="Registered colleges"
            head={["College", "College ID", "Status", "Students", "Staff", "Decision"]}
            rows={board.rows.map((college) => [
              <div key={`${college.id}-name`} className="min-w-[180px]">
                <Link
                  href={`/admin/colleges/${college.id}`}
                  className="text-[12.5px] font-semibold text-ink hover:text-teal-deep"
                >
                  {college.name}
                </Link>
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
              <span key={`${college.id}-staff`} className="tabular text-[12px] text-slate-ink">
                {college.staff}
              </span>,
              canDecide ? (
                <CollegeDecision key={`${college.id}-decision`} collegeId={college.id} status={college.status} />
              ) : (
                <Link
                  key={`${college.id}-open`}
                  href={`/admin/colleges/${college.id}`}
                  className="text-[11.5px] font-semibold text-teal-deep hover:underline"
                >
                  Open
                </Link>
              ),
            ])}
          />
        )}
      </Panel>

      {board.page > 1 || board.hasMore ? (
        <div className="mt-4 flex items-center justify-between text-[12px] text-slate-ink">
          <span>Page {board.page}</span>
          <div className="flex gap-2">
            {board.page > 1 ? (
              <Link
                href={`/admin/colleges?page=${board.page - 1}${query.q ? `&q=${encodeURIComponent(query.q)}` : ""}${query.status ? `&status=${query.status}` : ""}`}
                className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-ink"
              >
                Previous
              </Link>
            ) : null}
            {board.hasMore ? (
              <Link
                href={`/admin/colleges?page=${board.page + 1}${query.q ? `&q=${encodeURIComponent(query.q)}` : ""}${query.status ? `&status=${query.status}` : ""}`}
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
