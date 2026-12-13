"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { RequestError, postJson } from "@/lib/client/api";

type Decision = "APPROVE" | "REJECT" | "SUSPEND" | "REACTIVATE";

export function CollegeDecision({
  collegeId,
  status,
}: {
  collegeId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  async function decide(decision: Decision, note?: string) {
    setBusy(decision);
    setError(null);
    try {
      await postJson(`/api/v1/platform/colleges/${collegeId}`, {
        decision,
        reason: note || undefined,
      });
      setRejecting(false);
      setReason("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save that decision.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-1.5">
        {status === "PENDING" || status === "REJECTED" ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("APPROVE")}
            className="rounded-lg bg-teal px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-deep disabled:opacity-50"
          >
            {busy === "APPROVE" ? "Approving…" : "Approve"}
          </button>
        ) : null}
        {status === "ACTIVE" ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("SUSPEND")}
            className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-ink hover:text-danger disabled:opacity-50"
          >
            {busy === "SUSPEND" ? "Suspending…" : "Suspend"}
          </button>
        ) : null}
        {status === "SUSPENDED" ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => decide("REACTIVATE")}
            className="rounded-lg bg-teal px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-deep disabled:opacity-50"
          >
            {busy === "REACTIVATE" ? "Restoring…" : "Reactivate"}
          </button>
        ) : null}
        {status !== "REJECTED" && status !== "SUSPENDED" ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => setRejecting((value) => !value)}
            className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-ink hover:text-danger disabled:opacity-50"
          >
            Reject
          </button>
        ) : null}
      </div>

      {rejecting ? (
        <div className="w-[240px] space-y-1.5 rounded-xl border border-line bg-white p-2">
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Reason (required, recorded in the audit log)"
            className="w-full rounded-lg border border-line px-2 py-1.5 text-[11px] text-ink outline-none focus:border-teal"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setRejecting(false)}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy !== null || reason.trim().length === 0}
              onClick={() => decide("REJECT", reason.trim())}
              className="rounded-lg bg-danger px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
            >
              {busy === "REJECT" ? "Rejecting…" : "Confirm reject"}
            </button>
          </div>
        </div>
      ) : null}

      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}

export function PlatformSignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await postJson("/api/v1/auth/logout");
      router.push("/platform/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className="rounded-lg border border-white/20 px-2.5 py-1 text-[11.5px] font-semibold text-white/80 hover:bg-white/10 disabled:opacity-50"
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
