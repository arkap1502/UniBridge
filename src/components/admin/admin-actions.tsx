"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { RequestError, patchJson, postJson } from "@/lib/client/api";

function message(caught: unknown, fallback: string): string {
  return caught instanceof RequestError ? caught.message : fallback;
}

/**
 * Two-step confirmation for a destructive action. The first press explains the
 * consequence; the second press sends the request. No browser `confirm()`.
 */
function ConfirmPanel({
  title,
  description,
  confirmLabel,
  tone = "danger",
  busy,
  disabled,
  onConfirm,
  children,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "danger" | "primary";
  busy: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  children?: React.ReactNode;
}) {
  const [confirmed, setConfirmed] = useState(false);

  if (!confirmed) {
    return (
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => setConfirmed(true)}
        className={
          tone === "danger"
            ? "rounded-lg border border-line px-2.5 py-1 text-[11.5px] font-semibold text-slate-ink hover:border-danger/40 hover:text-danger disabled:opacity-50"
            : "rounded-lg bg-teal px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-teal-deep disabled:opacity-50"
        }
      >
        {title}
      </button>
    );
  }

  return (
    <div
      role="alertdialog"
      aria-label={title}
      className="w-[260px] space-y-2 rounded-xl border border-line bg-white p-2.5 shadow-lg"
    >
      <p className="text-[11.5px] leading-relaxed text-slate-ink">{description}</p>
      {children}
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setConfirmed(false)}
          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-ink"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy || disabled}
          onClick={onConfirm}
          className={
            tone === "danger"
              ? "rounded-lg bg-danger px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
              : "rounded-lg bg-teal px-2 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
          }
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </div>
  );
}

type Decision = "APPROVE" | "REJECT" | "SUSPEND" | "REACTIVATE";

/** College approval and suspension controls. Super admin only on the server. */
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
  const [reason, setReason] = useState("");

  async function decide(decision: Decision, note?: string) {
    setBusy(decision);
    setError(null);
    try {
      await postJson(`/api/v1/admin/colleges/${collegeId}`, {
        decision,
        reason: note || undefined,
      });
      setReason("");
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not save that decision."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-1.5">
        {status === "PENDING" || status === "REJECTED" ? (
          <ConfirmPanel
            title="Approve"
            description="Approves the college and issues a unique College ID. Staff can sign in after this."
            confirmLabel="Approve college"
            tone="primary"
            busy={busy !== null}
            onConfirm={() => decide("APPROVE")}
          />
        ) : null}

        {status === "ACTIVE" ? (
          <ConfirmPanel
            title="Suspend"
            description="Suspends the college and ends every staff and student session at it."
            confirmLabel="Suspend college"
            busy={busy !== null}
            onConfirm={() => decide("SUSPEND")}
          />
        ) : null}

        {status === "SUSPENDED" ? (
          <ConfirmPanel
            title="Reactivate"
            description="Restores access for the college and its people."
            confirmLabel="Reactivate"
            tone="primary"
            busy={busy !== null}
            onConfirm={() => decide("REACTIVATE")}
          />
        ) : null}

        {status !== "REJECTED" && status !== "SUSPENDED" ? (
          <ConfirmPanel
            title="Reject"
            description="A reason is required and recorded in the audit log."
            confirmLabel="Reject college"
            busy={busy !== null}
            disabled={reason.trim().length === 0}
            onConfirm={() => decide("REJECT", reason.trim())}
          >
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={2}
              maxLength={500}
              aria-label="Reason for rejection"
              placeholder="Reason (required)"
              className="w-full rounded-lg border border-line px-2 py-1.5 text-[11px] text-ink outline-none focus:border-teal"
            />
          </ConfirmPanel>
        ) : null}
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}

/** Issues a new College ID. The old code stops working at once. */
export function ReissueCode({ collegeId }: { collegeId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ code: string }>(`/api/v1/admin/colleges/${collegeId}/code`);
      setCode(result.code);
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not issue a new College ID."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {code ? <Alert tone="success">New College ID: {code}</Alert> : null}
      <ConfirmPanel
        title="Issue a new College ID"
        description="Every person at this college must use the new ID after this. The old one stops working."
        confirmLabel="Issue new ID"
        busy={busy}
        onConfirm={run}
      />
    </div>
  );
}

/** Approve or reject a pending Student ID check. */
export function VerificationDecision({ studentId }: { studentId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"APPROVE" | "REJECT" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "APPROVE" | "REJECT") {
    setBusy(decision);
    setError(null);
    try {
      await postJson(`/api/v1/admin/verifications/${studentId}`, {
        decision,
        note: note.trim() || undefined,
      });
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not save that decision."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-1.5">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => decide("APPROVE")}
          className="rounded-lg bg-teal px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-teal-deep disabled:opacity-50"
        >
          {busy === "APPROVE" ? "Approving…" : "Approve"}
        </button>
        <ConfirmPanel
          title="Reject"
          description="The student is told to upload clearer proof. Their access stays closed."
          confirmLabel="Reject"
          busy={busy !== null}
          onConfirm={() => decide("REJECT")}
        >
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={300}
            aria-label="Reason for rejection"
            placeholder="What should the student fix?"
            className="w-full rounded-lg border border-line px-2 py-1.5 text-[11px] text-ink outline-none focus:border-teal"
          />
        </ConfirmPanel>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}

type UpdateInput = {
  status?: "ACTIVE" | "SUSPENDED";
  role?: "COLLEGE_ADMIN" | "FACULTY" | "PLACEMENT" | "LIBRARIAN";
  rollNumber?: string;
  reason?: string;
};

/** Suspend, reactivate, change a staff role, or correct a Student ID. */
export function AccountActions({
  userId,
  status,
  role,
  isStudent,
  memberId,
  canManage,
  canChangeRole,
  roleChoices,
}: {
  userId: string;
  status: string;
  role: string;
  isStudent: boolean;
  memberId: string | null;
  canManage: boolean;
  canChangeRole: boolean;
  roleChoices: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [nextRole, setNextRole] = useState(role);
  const [rollNumber, setRollNumber] = useState(memberId ?? "");

  if (!canManage && !canChangeRole && !isStudent) {
    return <span className="text-[11.5px] text-muted">View only</span>;
  }

  async function send(input: UpdateInput, label: string) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await patchJson(`/api/v1/admin/accounts/${userId}`, input);
      setDone(label);
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not save that change."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">{done}</Alert> : null}

      {canManage ? (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {status === "SUSPENDED" ? (
            <ConfirmPanel
              title="Reactivate"
              description="The account can sign in again."
              confirmLabel="Reactivate"
              tone="primary"
              busy={busy}
              onConfirm={() => send({ status: "ACTIVE" }, "Account reactivated.")}
            />
          ) : (
            <ConfirmPanel
              title="Suspend"
              description="Ends every session and forgotten device for this account."
              confirmLabel="Suspend"
              busy={busy}
              onConfirm={() => send({ status: "SUSPENDED", reason: reason.trim() || undefined }, "Account suspended.")}
            >
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={300}
                aria-label="Reason for suspension"
                placeholder="Reason (recorded)"
                className="w-full rounded-lg border border-line px-2 py-1.5 text-[11px] text-ink outline-none focus:border-teal"
              />
            </ConfirmPanel>
          )}
        </div>
      ) : null}

      {canChangeRole ? (
        <div className="flex items-center justify-end gap-1.5">
          <select
            value={nextRole}
            onChange={(event) => setNextRole(event.target.value)}
            aria-label="Staff role"
            className="h-8 rounded-lg border border-line bg-white px-2 text-[11.5px] text-ink"
          >
            {[...new Set([role, ...roleChoices])].map((choice) => (
              <option key={choice} value={choice}>
                {choice.replace(/_/g, " ")}
              </option>
            ))}
          </select>
          <ConfirmPanel
            title="Save role"
            description="Changing a role signs this person out of every session."
            confirmLabel="Save role"
            tone="primary"
            busy={busy}
            disabled={nextRole === role}
            onConfirm={() => send({ role: nextRole as UpdateInput["role"] }, "Role updated.")}
          />
        </div>
      ) : null}

      {isStudent && canManage ? (
        <div className="flex items-center justify-end gap-1.5">
          <input
            value={rollNumber}
            onChange={(event) => setRollNumber(event.target.value)}
            aria-label="Student ID"
            maxLength={32}
            className="h-8 w-[130px] rounded-lg border border-line px-2 font-mono text-[11.5px] text-ink"
          />
          <ConfirmPanel
            title="Save ID"
            description="The corrected Student ID must be unique in this college."
            confirmLabel="Save ID"
            tone="primary"
            busy={busy}
            disabled={rollNumber.trim().length === 0 || rollNumber.trim() === (memberId ?? "")}
            onConfirm={() => send({ rollNumber: rollNumber.trim() }, "Student ID updated.")}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Refreshes the session's strong-check time for sensitive actions. */
export function StepUpPanel({ validUntil }: { validUntil: string | null }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/v1/admin/auth/step-up", { code });
      setCode("");
      setDone(true);
    } catch (caught) {
      setError(message(caught, "That code was not accepted."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-[12px] leading-relaxed text-slate-ink">
        {validUntil
          ? `Sensitive actions are confirmed until ${new Date(validUntil).toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            })}.`
          : "Sensitive actions need a current code."}
      </p>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">Identity confirmed. Continue in the portal.</Alert> : null}
      <TextField
        label="Current authenticator code"
        name="stepUpCode"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={20}
        required
      />
      <Button type="submit" variant="secondary" loading={busy}>
        Confirm identity
      </Button>
    </form>
  );
}
