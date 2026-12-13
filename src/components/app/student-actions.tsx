"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, deleteJson, patchJson, postJson } from "@/lib/client/api";
import { cx } from "@/lib/cx";

/* ------------------------------------------------------------------- jobs */

export function ShareJobButton({ jobId }: { jobId: string }) {
  const [message, setMessage] = useState<string | null>(null);

  async function share() {
    const url = `${window.location.origin}/jobs/${jobId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Job on UniBridge", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage("Link copied");
    } catch {
      setMessage("Could not copy the link");
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={share}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[12px] font-semibold text-slate-ink transition hover:border-teal/50 hover:text-teal-deep"
      >
        <Icon name="arrowUpRight" className="h-4 w-4" /> Share
      </button>
      {message ? <span className="text-[10.5px] text-muted">{message}</span> : null}
    </span>
  );
}

export function ReportJobButton({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("MISLEADING");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/v1/student/jobs/${jobId}/report`, { reason, detail: detail || undefined });
      setMessage("Report sent to your placement cell.");
      setOpen(false);
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not send the report.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-[11.5px]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 text-slate-ink underline decoration-line hover:text-teal-deep"
      >
        <Icon name="alert" className="h-3.5 w-3.5" /> Report this job
      </button>
      {message ? <p className="mt-1 text-teal-deep">{message}</p> : null}
      {open ? (
        <div className="mt-2 space-y-2 rounded-xl border border-line bg-white p-3">
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="h-9 w-full rounded-lg border border-line bg-white px-2 text-[12px]"
          >
            <option value="MISLEADING">Misleading details</option>
            <option value="SCAM">Suspected scam</option>
            <option value="DUPLICATE">Duplicate listing</option>
            <option value="EXPIRED">Expired role</option>
            <option value="OTHER">Other</option>
          </select>
          <textarea
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="What looks wrong? (optional)"
            className="w-full rounded-lg border border-line px-2 py-1.5 text-[12px]"
          />
          <Button type="button" onClick={submit} disabled={busy}>
            {busy ? "Sending…" : "Send report"}
          </Button>
          {error ? <p className="text-danger">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export function JobSaveButton({
  jobId,
  initialSaved,
  label = false,
}: {
  jobId: string;
  initialSaved: boolean;
  label?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ saved: boolean }>(`/api/v1/student/jobs/${jobId}/save`);
      setSaved(result.saved);
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save this role.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={saved}
        aria-label={saved ? "Remove from saved roles" : "Save this role"}
        className={cx(
          "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition disabled:opacity-50",
          saved
            ? "border-teal/50 bg-teal-tint text-teal-deep"
            : "border-line bg-white text-slate-ink hover:border-teal/50 hover:text-teal-deep",
        )}
      >
        <Icon name="star" className="h-4 w-4" />
        {label ? (saved ? "Saved" : "Save") : null}
      </button>
      {error ? <span className="text-[10.5px] text-danger">{error}</span> : null}
    </span>
  );
}

export function ApplyForm({
  jobId,
  eligible,
  applied,
  hasResume,
}: {
  jobId: string;
  eligible: boolean;
  applied: boolean;
  hasResume: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(applied);

  if (done) {
    return (
      <div className="rounded-xl border border-teal/30 bg-teal-tint/60 px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-teal-deep">
          <Icon name="checkCircle" className="h-4 w-4" /> Application submitted
        </p>
        <a href="/applications" className="mt-1 inline-block text-[11.5px] font-semibold text-teal-deep underline">
          Track it under Applications
        </a>
      </div>
    );
  }

  if (!eligible) {
    return (
      <div className="rounded-xl border border-amber/40 bg-amber-tint/70 px-3.5 py-3 text-[12px] leading-relaxed text-[#92400e]">
        You do not meet the eligibility rules for this role yet. Improve the skills and score shown
        above, then apply.
      </div>
    );
  }

  if (!hasResume) {
    return (
      <div className="rounded-xl border border-amber/40 bg-amber-tint/70 px-3.5 py-3 text-[12px] leading-relaxed text-[#92400e]">
        Add your resume before you apply.{" "}
        <a href="/resume" className="font-semibold underline">
          Open resume
        </a>
      </div>
    );
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/v1/student/jobs/${jobId}/apply`, { coverNote: note.trim() || undefined });
      setDone(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not submit your application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <label htmlFor={`note-${jobId}`} className="text-[11.5px] font-semibold text-ink">
        Note to the placement cell (optional)
      </label>
      <textarea
        id={`note-${jobId}`}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        maxLength={1000}
        rows={3}
        className="w-full rounded-xl border border-line bg-white px-3 py-2 text-[12.5px] text-ink outline-none focus:border-teal"
        placeholder="Why you are a good fit for this role"
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" onClick={submit} disabled={busy} className="w-full justify-center">
        <Icon name="briefcase" className="h-3.5 w-3.5" />
        {busy ? "Submitting…" : "Apply now"}
      </Button>
    </div>
  );
}

export function WithdrawButton({ applicationId }: { applicationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withdraw() {
    if (!window.confirm("Withdraw this application? The placement cell will be notified.")) return;
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/v1/student/applications/${applicationId}/withdraw`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not withdraw.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={withdraw}
        disabled={busy}
        className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-ink transition hover:border-danger/40 hover:text-danger disabled:opacity-50"
      >
        {busy ? "Withdrawing…" : "Withdraw"}
      </button>
      {error ? <span className="text-[10.5px] text-danger">{error}</span> : null}
    </span>
  );
}

/* ---------------------------------------------------------------- privacy */

export type PrivacyValues = {
  shareResumeWithEmployers: boolean;
  showOnLeaderboard: boolean;
  allowMentorHistory: boolean;
};

const PRIVACY_ROWS: { key: keyof PrivacyValues; title: string; body: string }[] = [
  {
    key: "shareResumeWithEmployers",
    title: "Share my resume with matched employers",
    body: "Only employers whose roles you apply to can open the resume snapshot you send.",
  },
  {
    key: "showOnLeaderboard",
    title: "Show me on the college leaderboard",
    body: "Your rank is shown with your roll number, never your marks breakdown.",
  },
  {
    key: "allowMentorHistory",
    title: "Let mentors see my practice history",
    body: "Faculty in your department can see topic scores to suggest revision.",
  },
];

export function PrivacyToggles({ initial }: { initial: PrivacyValues }) {
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState<keyof PrivacyValues | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(key: keyof PrivacyValues) {
    const next = { ...values, [key]: !values[key] };
    setValues(next);
    setBusy(key);
    setError(null);
    try {
      await patchJson("/api/v1/student/privacy", { [key]: next[key] });
    } catch (caught) {
      setValues(values);
      setError(caught instanceof RequestError ? caught.message : "Could not save that change.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      {error ? (
        <div className="mb-3">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}
      <ul className="divide-y divide-line-soft">
        {PRIVACY_ROWS.map((row) => (
          <li key={row.key} className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-0">
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-ink">{row.body}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values[row.key]}
              aria-label={row.title}
              disabled={busy === row.key}
              onClick={() => toggle(row.key)}
              className={cx(
                "relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:opacity-60",
                values[row.key] ? "bg-teal" : "bg-line",
              )}
            >
              <span
                className={cx(
                  "h-4 w-4 rounded-full bg-white shadow transition",
                  values[row.key] ? "ml-auto mr-0.5" : "ml-0.5",
                )}
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SessionRevokeButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revoke() {
    setBusy(true);
    setError(null);
    try {
      await deleteJson(`/api/v1/student/privacy/sessions/${sessionId}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not sign out that device.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={revoke}
        disabled={busy}
        className="rounded-lg border border-line px-2 py-1 text-[11px] font-semibold text-ink transition hover:border-danger/40 hover:text-danger disabled:opacity-50"
      >
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error ? <span className="text-[10.5px] text-danger">{error}</span> : null}
    </span>
  );
}

/* ---------------------------------------------------------------- profile */

export type ProfileValues = {
  fullName: string;
  rollNumber: string;
  email: string;
  department: string;
  course: string;
  graduationYear: string;
  phone: string;
  domain: string;
  preferredLocation: string;
  preferredWorkMode: string;
  collegeName: string;
  collegeCode: string | null;
};

export function ProfileForm({ initial }: { initial: ProfileValues }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function set<K extends keyof ProfileValues>(key: K, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await patchJson("/api/v1/student/profile", {
        fullName: values.fullName.trim(),
        department: values.department.trim() || undefined,
        course: values.course.trim() || undefined,
        graduationYear: values.graduationYear ? Number(values.graduationYear) : undefined,
        phone: values.phone.trim() || undefined,
        domain: values.domain.trim() || undefined,
        preferredLocation: values.preferredLocation.trim() || undefined,
        preferredWorkMode: values.preferredWorkMode || undefined,
      });
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {saved ? <Alert tone="success">Profile saved.</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name" value={values.fullName} onChange={(v) => set("fullName", v)} />
        <Field label="Student ID" value={values.rollNumber} readOnly />
        <Field label="College" value={values.collegeName} readOnly />
        <Field label="College code" value={values.collegeCode ?? "Not issued"} readOnly />
        <Field label="Email" value={values.email} readOnly />
        <Field label="Department" value={values.department} onChange={(v) => set("department", v)} />
        <Field label="Course" value={values.course} onChange={(v) => set("course", v)} />
        <Field
          label="Graduation year"
          value={values.graduationYear}
          onChange={(v) => set("graduationYear", v)}
          type="number"
        />
        <Field label="Phone" value={values.phone} onChange={(v) => set("phone", v)} />
        <Field label="Domain" value={values.domain} onChange={(v) => set("domain", v)} />
        <Field
          label="Preferred location"
          value={values.preferredLocation}
          onChange={(v) => set("preferredLocation", v)}
        />
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-ink">Preferred work mode</span>
          <select
            value={values.preferredWorkMode}
            onChange={(event) => set("preferredWorkMode", event.target.value)}
            className="h-10 w-full rounded-xl border border-line bg-white px-3 text-[12.5px] text-ink outline-none focus:border-teal"
          >
            <option value="">Not set</option>
            <option value="ONSITE">On-site</option>
            <option value="HYBRID">Hybrid</option>
            <option value="REMOTE">Remote</option>
          </select>
        </label>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save profile"}
        </Button>
        <p className="text-[11px] text-slate-ink">
          Your student ID, email and college are managed by your college.
        </p>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  readOnly,
  type = "text",
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11.5px] font-semibold text-ink">{label}</span>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        className={cx(
          "h-10 w-full rounded-xl border border-line px-3 text-[12.5px] outline-none",
          readOnly ? "bg-mist text-slate-ink" : "bg-white text-ink focus:border-teal",
        )}
      />
    </label>
  );
}
