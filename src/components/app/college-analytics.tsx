"use client";

import { Icon } from "@/components/app/icons";

export type AnalyticsExportRow = {
  section: string;
  label: string;
  value: string | number;
};

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Downloads the numbers shown on the analytics screen as a small CSV report. */
export function ExportAnalyticsButton({ rows }: { rows: AnalyticsExportRow[] }) {
  function download() {
    const csv = [["Section", "Metric", "Value"], ...rows.map((row) => [row.section, row.label, row.value])]
      .map((line) => line.map(csvCell).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `college-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={rows.length === 0}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-ink-soft disabled:opacity-50"
    >
      <Icon name="download" className="h-3.5 w-3.5" /> Export report
    </button>
  );
}
