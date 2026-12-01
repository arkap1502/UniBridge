"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { patchJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";

export type StudentCsvRow = {
  fullName: string;
  rollNumber: string;
  email: string;
  department: string | null;
  course: string | null;
  graduationYear: number | null;
  averageScore: number | null;
  streakDays: number;
  statusLabel: string;
  joinedOn: string;
};

function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Downloads the rows on screen as a spreadsheet, without a server round trip. */
export function ExportStudentsButton({ rows }: { rows: StudentCsvRow[] }) {
  function download() {
    const head = [
      "Name",
      "Roll number",
      "Email",
      "Department",
      "Course",
      "Graduation year",
      "Average score",
      "Streak days",
      "Status",
      "Joined",
    ];
    const body = rows.map((row) => [
      row.fullName,
      row.rollNumber,
      row.email,
      row.department,
      row.course,
      row.graduationYear,
      row.averageScore,
      row.streakDays,
      row.statusLabel,
      row.joinedOn,
    ]);
    const csv = [head, ...body].map((line) => line.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `students-${new Date().toISOString().slice(0, 10)}.csv`;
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
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist disabled:opacity-50"
    >
      <Icon name="download" className="h-3.5 w-3.5" /> Export
    </button>
  );
}

const buttonTone = {
  primary: "bg-teal text-white hover:bg-teal-deep",
  quiet: "border border-line bg-white text-ink hover:bg-mist",
  danger: "border border-[#f3d6d6] bg-white text-[#b42318] hover:bg-[#fef3f2]",
} as const;

/**
 * Approve / revoke a student's college verification. The class session's role
 * is checked here only to hide the controls; the API enforces it again.
 */
export function StudentVerificationActions({
  studentId,
  approved,
  canDecide,
  redirectTo,
}: {
  studentId: string;
  approved: boolean;
  canDecide: boolean;
  /** Send the viewer here after a decision instead of refreshing the page. */
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<"APPROVE" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!canDecide) {
    return (
      <p className="text-[11.5px] text-slate-ink">
        Your role can view this student but cannot change their verification.
      </p>
    );
  }

  async function decide(decision: "APPROVE" | "REJECT") {
    setPending(decision);
    setError(null);
    setDone(null);
    try {
      await patchJson(`/api/v1/college/verifications/${studentId}`, { decision });
      setDone(
        decision === "APPROVE"
          ? "Student approved. Jobs, applications and the library are now open to them."
          : "Verification revoked. The student has been notified.",
      );
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Something went wrong.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {approved ? (
          <button
            type="button"
            onClick={() => decide("REJECT")}
            disabled={pending !== null}
            className={cx(
              "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold transition disabled:opacity-50",
              buttonTone.danger,
            )}
          >
            <Icon name="x" className="h-3 w-3" />{" "}
            {pending === "REJECT" ? "Revoking…" : "Revoke verification"}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => decide("APPROVE")}
              disabled={pending !== null}
              className={cx(
                "inline-flex h-8 items-center gap-1 rounded-lg px-3 text-[11.5px] font-semibold transition disabled:opacity-50",
                buttonTone.primary,
              )}
            >
              <Icon name="check" className="h-3 w-3" />{" "}
              {pending === "APPROVE" ? "Approving…" : "Approve"}
            </button>
            <button
              type="button"
              onClick={() => decide("REJECT")}
              disabled={pending !== null}
              className={cx(
                "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold transition disabled:opacity-50",
                buttonTone.quiet,
              )}
            >
              <Icon name="x" className="h-3 w-3" />{" "}
              {pending === "REJECT" ? "Sending…" : "Not approved"}
            </button>
          </>
        )}
      </div>
      {done ? <p className="mt-1.5 text-[11px] font-medium text-teal-deep">{done}</p> : null}
      {error ? <p className="mt-1.5 text-[11px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}
