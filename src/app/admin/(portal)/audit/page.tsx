import Link from "next/link";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, EmptyState, Panel, Table } from "@/components/app/ui";
import { requireAdminPage } from "@/lib/admin/page";
import { listAdminAudit } from "@/lib/admin/audit";
import { isSuperAdmin } from "@/lib/admin/policy";
import { adminAuditQuerySchema } from "@/lib/validation/admin";

export const metadata: Metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const parsed = adminAuditQuerySchema.safeParse({
    q: typeof params.q === "string" ? params.q : undefined,
    outcome: typeof params.outcome === "string" ? params.outcome : undefined,
    page: typeof params.page === "string" ? params.page : undefined,
  });
  const query = parsed.success ? parsed.data : {};
  const board = await listAdminAudit(session, query);

  return (
    <>
      <PageHeader
        eyebrow="Trust"
        title="Audit log"
        description={
          isSuperAdmin(session.role)
            ? "Every administrative action, newest first. Entries cannot be edited or deleted."
            : "Actions that touched your college. Other colleges' entries are not visible."
        }
      />

      <form method="get" className="mt-5 flex flex-wrap items-end gap-2 rounded-2xl border border-line bg-white p-3">
        <label className="flex min-w-[210px] flex-1 flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Search
          <input
            name="q"
            defaultValue={query.q ?? ""}
            placeholder="Action, actor or detail"
            maxLength={80}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink outline-none focus:border-teal"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] font-semibold text-ink">
          Result
          <select
            name="outcome"
            defaultValue={query.outcome ?? ""}
            className="h-10 rounded-xl border border-line bg-white px-3 text-[13px] text-ink"
          >
            <option value="">All</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILURE">Failure</option>
          </select>
        </label>
        <button
          type="submit"
          className="h-10 rounded-xl bg-ink px-4 text-[12.5px] font-semibold text-white hover:bg-ink-soft"
        >
          Apply
        </button>
        <Link
          href="/admin/audit"
          className="flex h-10 items-center rounded-xl border border-line px-3 text-[12.5px] font-semibold text-slate-ink"
        >
          Clear
        </Link>
      </form>

      <p className="mt-3 text-[11.5px] text-slate-ink">
        {board.total} entr{board.total === 1 ? "y" : "ies"} · append-only table
      </p>

      <Panel padded={false} className="mt-3 overflow-hidden">
        {board.rows.length === 0 ? (
          <div className="p-5">
            <EmptyState title="No audit entries match" description="Change the filters to see more." />
          </div>
        ) : (
          <Table
            caption="Administrative audit log"
            head={["When", "Action", "Actor", "Target", "Result", "Detail"]}
            rows={board.rows.map((row) => [
              <span key={`${row.id}-when`} className="whitespace-nowrap text-[11.5px] text-slate-ink">
                {new Date(row.createdAt).toLocaleString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>,
              <span key={`${row.id}-action`} className="text-[12px] font-semibold text-ink">
                {row.action}
              </span>,
              <span key={`${row.id}-actor`} className="text-[11.5px] text-slate-ink">
                {row.actorEmail ?? "system"}
              </span>,
              <span key={`${row.id}-target`} className="max-w-[150px] truncate font-mono text-[10.5px] text-slate-ink">
                {row.target ?? "—"}
              </span>,
              <Badge key={`${row.id}-outcome`} tone={row.outcome === "FAILURE" ? "red" : "green"}>
                {row.outcome ?? "—"}
              </Badge>,
              <span key={`${row.id}-detail`} className="text-[11.5px] text-slate-ink">
                {row.detail ?? "—"}
              </span>,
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
                href={`/admin/audit?page=${board.page - 1}${query.q ? `&q=${encodeURIComponent(query.q)}` : ""}${query.outcome ? `&outcome=${query.outcome}` : ""}`}
                className="rounded-lg border border-line bg-white px-3 py-1.5 font-semibold text-ink"
              >
                Previous
              </Link>
            ) : null}
            {board.hasMore ? (
              <Link
                href={`/admin/audit?page=${board.page + 1}${query.q ? `&q=${encodeURIComponent(query.q)}` : ""}${query.outcome ? `&outcome=${query.outcome}` : ""}`}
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
