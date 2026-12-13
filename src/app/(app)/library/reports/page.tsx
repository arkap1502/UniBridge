import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { CsvImportPanel, StockAdjustForm } from "@/components/app/library-admin-tools";
import { ActionLink, EmptyState, Panel, PanelHeader, Table } from "@/components/app/ui";
import { LIBRARY_ROLES } from "@/lib/college/access";
import { getLibraryReport, listStockLog, type ReportKind } from "@/lib/college/library-stock";
import { getLibraryStats } from "@/lib/college/library";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Library reports" };
export const dynamic = "force-dynamic";

const REPORTS: { key: ReportKind; label: string; description: string }[] = [
  { key: "OUT_OF_STOCK", label: "Out of stock", description: "Titles with no free copy" },
  { key: "LOW_STOCK", label: "Low stock", description: "Two or fewer copies on the shelf" },
  { key: "OVERDUE", label: "Overdue", description: "Loans past their due date" },
  { key: "MOST_ISSUED", label: "Most issued", description: "Titles borrowed most often" },
];

type Params = Promise<{ type?: string; q?: string }>;

export default async function LibraryReportsPage({ searchParams }: { searchParams: Params }) {
  const viewer = await requireStaff();
  if (!viewer.preview && !(LIBRARY_ROLES as readonly string[]).includes(viewer.context.user.role)) {
    redirect("/college");
  }

  const params = await searchParams;
  const kind = (REPORTS.find((row) => row.key === params.type)?.key ?? "OUT_OF_STOCK") as ReportKind;
  const q = params.q?.trim() || undefined;
  const collegeId = viewer.context.college?.id ?? "";

  const [rows, log, stats, books] = await Promise.all([
    getLibraryReport(collegeId, kind, q),
    listStockLog(collegeId, 25),
    getLibraryStats(collegeId),
    prisma.book.findMany({
      where: { collegeId, deletedAt: null },
      orderBy: { title: "asc" },
      take: 300,
      select: { id: true, title: true, totalCopies: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Library stock and reports"
        description="Every stock movement is logged. Import new stock from a CSV and review the shelf."
        initials={viewer.initials}
        actions={<ActionLink href="/library" icon="library">Back to library</ActionLink>}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Panel padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
              <SectionHeading
                title="Reports"
                description={`${stats.titles} titles · ${stats.copies} copies · ${stats.available} on the shelf`}
                className="mb-0"
              />
              <form method="get" className="flex items-center gap-2">
                <input type="hidden" name="type" value={kind} />
                <input
                  name="q"
                  defaultValue={q}
                  placeholder="Search in this report"
                  className="h-9 w-[190px] rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-ink px-2.5 text-[11.5px] font-semibold text-white"
                >
                  <Icon name="search" className="h-3 w-3" /> Search
                </button>
              </form>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 px-5">
              {REPORTS.map((report) => (
                <Link
                  key={report.key}
                  href={`/library/reports?type=${report.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                  className={
                    report.key === kind
                      ? "rounded-full border border-ink bg-ink px-3 py-1.5 text-[11.5px] font-semibold text-white"
                      : "rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-ink hover:border-teal/40"
                  }
                >
                  {report.label}
                </Link>
              ))}
            </div>

            <p className="mt-2 px-5 text-[11px] text-slate-ink">
              {REPORTS.find((row) => row.key === kind)?.description}
            </p>

            <div className="mt-3">
              {rows.length === 0 ? (
                <div className="px-5 pb-5">
                  <EmptyState
                    icon="library"
                    title="Nothing in this report"
                    description="No books match this report and search."
                  />
                </div>
              ) : (
                <Table
                  caption="Library report"
                  head={["Title", "Details", "Value"]}
                  rows={rows.map((row) => [
                    <span key={`${row.key}-title`} className="text-[12.5px] font-semibold text-ink">
                      {row.title}
                    </span>,
                    <span key={`${row.key}-meta`} className="text-[12px] text-slate-ink">
                      {row.meta}
                    </span>,
                    <span key={`${row.key}-value`} className="tabular text-[12px] font-semibold text-ink">
                      {row.value}
                    </span>,
                  ])}
                />
              )}
            </div>
          </Panel>

          <Panel padded={false}>
            <div className="px-5 pt-4">
              <SectionHeading
                title="Stock log"
                description="Newest first. Every change carries a reason and an author."
                className="mb-0"
              />
            </div>
            <div className="mt-3">
              {log.length === 0 ? (
                <p className="px-5 pb-5 text-[11.5px] text-slate-ink">No stock changes recorded yet.</p>
              ) : (
                <Table
                  caption="Stock movements"
                  head={["Book", "Change", "Stock", "Reason", "When"]}
                  rows={log.map((row) => [
                    <span key={`${row.id}-book`} className="text-[12px] font-medium text-ink">
                      {row.bookTitle}
                    </span>,
                    <span
                      key={`${row.id}-change`}
                      className={
                        row.changeQty > 0
                          ? "text-[12px] font-semibold text-positive"
                          : "text-[12px] font-semibold text-danger"
                      }
                    >
                      {row.changeQty > 0 ? "+" : ""}
                      {row.changeQty}
                    </span>,
                    <span key={`${row.id}-stock`} className="tabular text-[11.5px] text-slate-ink">
                      {row.previousStock} → {row.newStock}
                    </span>,
                    <span key={`${row.id}-reason`} className="text-[11px] text-slate-ink">
                      {row.reason}
                    </span>,
                    <span key={`${row.id}-when`} className="text-[11px] text-muted">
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
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Adjust stock" description="Recorded with a reason" icon="layers" />
            <div className="mt-3">
              <StockAdjustForm books={books} />
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="CSV import" description="Preview first, then commit" icon="upload" />
            <div className="mt-3">
              <CsvImportPanel />
            </div>
          </Panel>

          <Panel className="bg-amber-tint/50">
            <p className="text-[11.5px] leading-relaxed text-[#92400e]">
              Headers: <strong>title, author, isbn, category, shelf_location, subject, semester,
              total_copies</strong>. Up to 200 rows and 200 KB. Cells that start with =, +, - or @ are
              rejected.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
