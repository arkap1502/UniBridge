"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Progress, StatusPill } from "@/components/app/ui";
import { getJson, patchJson, postJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";

const fieldClass =
  "h-9 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15";

const labelClass = "text-[11px] font-semibold text-ink";

function InlineError({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="mt-1 text-[11px] font-medium text-[#b42318]">{error}</p>;
}

export type PlacementDrive = {
  id: string;
  title: string;
  company: string;
  type: string;
  domain: string | null;
  location: string | null;
  workMode: string | null;
  isOpen: boolean;
  applyByLabel: string | null;
  daysLeft: number | null;
  applications: number;
  shortlisted: number;
  interview: number;
  offered: number;
};

type ApplicantRow = {
  applicationId: string;
  studentId: string;
  name: string;
  rollNumber: string;
  department: string | null;
  course: string | null;
  status: string;
  matchScore: number | null;
  appliedOn: string;
  appliedLabel: string;
  coverNote: string | null;
};

type ApplicantResponse = {
  drive: { id: string; title: string; company: string; isOpen: boolean };
  rows: ApplicantRow[];
};

const WORK_MODES = [
  { value: "", label: "Any work mode" },
  { value: "ONSITE", label: "On site" },
  { value: "REMOTE", label: "Remote" },
  { value: "HYBRID", label: "Hybrid" },
] as const;

const APPLICATION_STATUSES = [
  "APPLIED",
  "SHORTLISTED",
  "INTERVIEW",
  "OFFERED",
  "REJECTED",
  "JOINED",
] as const;

function csvCell(value: string | number | boolean | null): string {
  const text = value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Downloads the drives currently on screen, so officers can report without a round trip. */
export function ExportPlacementsButton({ rows }: { rows: PlacementDrive[] }) {
  function download() {
    const head = [
      "Company",
      "Role",
      "Type",
      "Domain",
      "Location",
      "Work mode",
      "Status",
      "Closes",
      "Applications",
      "Shortlisted",
      "Interview",
      "Offered",
    ];
    const body = rows.map((row) => [
      row.company,
      row.title,
      row.type,
      row.domain,
      row.location,
      row.workMode,
      row.isOpen ? "Open" : "Closed",
      row.applyByLabel,
      row.applications,
      row.shortlisted,
      row.interview,
      row.offered,
    ]);
    const csv = [head, ...body].map((line) => line.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `placements-${new Date().toISOString().slice(0, 10)}.csv`;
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

function parseSkills(value: string): string[] {
  return value
    .split(",")
    .map((skill) => skill.trim())
    .filter(Boolean)
    .slice(0, 15);
}

export function NewDriveForm({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!canManage) {
    return (
      <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
        Your role can review drives and applicants but cannot publish new ones. Ask a college admin
        or placement officer to post the opening.
      </p>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const minScore = String(form.get("minScore") ?? "").trim();
    const graduationYear = String(form.get("graduationYear") ?? "").trim();
    const applyBy = String(form.get("applyBy") ?? "").trim();
    const workMode = String(form.get("workMode") ?? "");
    const employmentType = String(form.get("employmentType") ?? "");
    const experienceLevel = String(form.get("experienceLevel") ?? "");
    const salaryMin = String(form.get("salaryMin") ?? "").trim();
    const salaryMax = String(form.get("salaryMax") ?? "").trim();

    setPending(true);
    setError(null);
    setDone(null);
    try {
      await postJson("/api/v1/college/placements", {
        title: String(form.get("title") ?? "").trim(),
        employerName: String(form.get("employerName") ?? "").trim(),
        type: String(form.get("type") ?? "JOB"),
        description: String(form.get("description") ?? "").trim(),
        domain: String(form.get("domain") ?? "").trim() || undefined,
        requiredSkills: parseSkills(String(form.get("requiredSkills") ?? "")),
        minScore: minScore ? Number(minScore) : undefined,
        graduationYear: graduationYear ? Number(graduationYear) : undefined,
        location: String(form.get("location") ?? "").trim() || undefined,
        workMode: workMode || undefined,
        employmentType: employmentType || undefined,
        experienceLevel: experienceLevel || undefined,
        salaryMin: salaryMin ? Number(salaryMin) : undefined,
        salaryMax: salaryMax ? Number(salaryMax) : undefined,
        payText: String(form.get("payText") ?? "").trim() || undefined,
        applyBy: applyBy || undefined,
        infoUrl: String(form.get("infoUrl") ?? "").trim() || undefined,
      });
      formElement.reset();
      setDone("Drive published. Eligible students will see it in their next match refresh.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not publish the drive.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <label htmlFor="drive-title" className={labelClass}>
            Role title
          </label>
          <input
            id="drive-title"
            name="title"
            required
            minLength={3}
            maxLength={120}
            placeholder="e.g. Junior Data Analyst"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div className="col-span-2">
          <label htmlFor="drive-employer" className={labelClass}>
            Company
          </label>
          <input
            id="drive-employer"
            name="employerName"
            required
            minLength={2}
            maxLength={120}
            placeholder="e.g. Nova Analytics"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-type" className={labelClass}>
            Type
          </label>
          <select id="drive-type" name="type" className={cx(fieldClass, "mt-1")} defaultValue="JOB">
            <option value="JOB">Job</option>
            <option value="INTERNSHIP">Internship</option>
          </select>
        </div>
        <div>
          <label htmlFor="drive-work-mode" className={labelClass}>
            Work mode
          </label>
          <select
            id="drive-work-mode"
            name="workMode"
            className={cx(fieldClass, "mt-1")}
            defaultValue=""
          >
            {WORK_MODES.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-2">
          <label htmlFor="drive-description" className={labelClass}>
            Description
          </label>
          <textarea
            id="drive-description"
            name="description"
            required
            minLength={20}
            maxLength={4000}
            rows={4}
            placeholder="What the role involves, who it suits and what the student will learn."
            className="mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15"
          />
        </div>
        <div>
          <label htmlFor="drive-domain" className={labelClass}>
            Domain (optional)
          </label>
          <input
            id="drive-domain"
            name="domain"
            maxLength={80}
            placeholder="Information Technology"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-location" className={labelClass}>
            Location (optional)
          </label>
          <input
            id="drive-location"
            name="location"
            maxLength={120}
            placeholder="Kolkata"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-employment" className={labelClass}>
            Employment type
          </label>
          <select
            id="drive-employment"
            name="employmentType"
            className={cx(fieldClass, "mt-1")}
            defaultValue=""
          >
            <option value="">Match the type above</option>
            <option value="FULL_TIME">Full-time</option>
            <option value="PART_TIME">Part-time</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="CONTRACT">Contract</option>
          </select>
        </div>
        <div>
          <label htmlFor="drive-experience" className={labelClass}>
            Experience level
          </label>
          <select
            id="drive-experience"
            name="experienceLevel"
            className={cx(fieldClass, "mt-1")}
            defaultValue=""
          >
            <option value="">Not stated</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="FRESHER">Fresher</option>
            <option value="ENTRY">Entry level</option>
            <option value="ASSOCIATE">Associate</option>
            <option value="MID">Mid-level</option>
            <option value="SENIOR">Senior</option>
          </select>
        </div>
        <div>
          <label htmlFor="drive-salary-min" className={labelClass}>
            Salary from (₹ per year)
          </label>
          <input
            id="drive-salary-min"
            name="salaryMin"
            type="number"
            min={0}
            step={1000}
            placeholder="600000"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-salary-max" className={labelClass}>
            Salary up to (₹ per year)
          </label>
          <input
            id="drive-salary-max"
            name="salaryMax"
            type="number"
            min={0}
            step={1000}
            placeholder="900000"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div className="col-span-2">
          <label htmlFor="drive-skills" className={labelClass}>
            Required skills (comma separated, optional)
          </label>
          <input
            id="drive-skills"
            name="requiredSkills"
            placeholder="SQL, Python, Communication"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-min-score" className={labelClass}>
            Minimum score (optional)
          </label>
          <input
            id="drive-min-score"
            name="minScore"
            type="number"
            min={0}
            max={100}
            step={1}
            placeholder="70"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-graduation-year" className={labelClass}>
            Graduation year (optional)
          </label>
          <input
            id="drive-graduation-year"
            name="graduationYear"
            type="number"
            min={2000}
            max={2100}
            step={1}
            placeholder="2027"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-pay" className={labelClass}>
            Pay (optional)
          </label>
          <input
            id="drive-pay"
            name="payText"
            maxLength={60}
            placeholder="₹6 LPA"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div>
          <label htmlFor="drive-apply-by" className={labelClass}>
            Apply by (optional)
          </label>
          <input
            id="drive-apply-by"
            name="applyBy"
            type="date"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
        <div className="col-span-2">
          <label htmlFor="drive-info-url" className={labelClass}>
            More details link (optional)
          </label>
          <input
            id="drive-info-url"
            name="infoUrl"
            type="url"
            maxLength={200}
            placeholder="https://…"
            className={cx(fieldClass, "mt-1")}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-teal text-[12.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
      >
        <Icon name="plus" className="h-3.5 w-3.5" /> {pending ? "Publishing…" : "Publish drive"}
      </button>
      {done ? <p className="text-[11px] font-medium text-teal-deep">{done}</p> : null}
      <InlineError error={error} />
    </form>
  );
}

function DriveMeta({ drive }: { drive: PlacementDrive }) {
  const parts = [drive.company, drive.type === "INTERNSHIP" ? "Internship" : "Job"];
  if (drive.domain) parts.push(drive.domain);
  if (drive.location) parts.push(drive.location);
  if (drive.workMode) {
    parts.push(
      drive.workMode === "REMOTE"
        ? "Remote"
        : drive.workMode === "HYBRID"
          ? "Hybrid"
          : "On site",
    );
  }
  return <p className="mt-0.5 text-[11.5px] text-slate-ink">{parts.join(" · ")}</p>;
}

function deadlineText(drive: PlacementDrive): string {
  if (!drive.applyByLabel) return "No deadline set";
  if (drive.daysLeft === null) return `Closes ${drive.applyByLabel}`;
  if (drive.daysLeft < 0) return `Closed ${drive.applyByLabel}`;
  if (drive.daysLeft === 0) return `Closes today (${drive.applyByLabel})`;
  if (drive.daysLeft === 1) return `Closes tomorrow (${drive.applyByLabel})`;
  return `Closes in ${drive.daysLeft} days (${drive.applyByLabel})`;
}

function ApplicantPanel({
  drive,
  canManage,
  onClose,
  onChanged,
}: {
  drive: PlacementDrive;
  canManage: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [rows, setRows] = useState<ApplicantRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const payload = await getJson<ApplicantResponse>(
        `/api/v1/college/placements/${drive.id}/applicants`,
      );
      setRows(payload.rows);
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not load applicants.");
    }
  }, [drive.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function changeStatus(applicationId: string, status: string) {
    setBusyId(applicationId);
    setError(null);
    try {
      await patchJson(`/api/v1/college/applications/${applicationId}`, { status });
      setRows((current) =>
        current
          ? current.map((row) =>
              row.applicationId === applicationId ? { ...row, status } : row,
            )
          : current,
      );
      onChanged();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not update the status.");
    } finally {
      setBusyId(null);
    }
  }

  const counts = (rows ?? []).reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] ?? 0) + 1;
    return acc;
  }, {});
  const driveState = !drive.isOpen
    ? "Closed"
    : drive.daysLeft !== null && drive.daysLeft < 0
      ? "Expired"
      : "Open";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/35 p-0 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="applicants-heading"
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-[620px] flex-col overflow-hidden rounded-none bg-white shadow-2xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line-soft px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold tracking-[0.1em] text-teal-deep uppercase">
              Applicants
            </p>
            <h2 id="applicants-heading" className="mt-0.5 truncate text-[16px] font-bold text-ink">
              {drive.title}
            </h2>
            <p className="mt-0.5 text-[11.5px] text-slate-ink">
              {drive.company} · {driveState} drive
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close applicants"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-slate-ink transition hover:bg-mist"
          >
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        </header>

        <div className="flex flex-wrap gap-1.5 border-b border-line-soft px-5 py-3">
          <Badge tone="grey">{rows?.length ?? 0} total</Badge>
          <Badge tone="blue">{counts.INTERVIEW ?? 0} interview</Badge>
          <Badge tone="teal">{(counts.OFFERED ?? 0) + (counts.JOINED ?? 0)} offers</Badge>
          {counts.WITHDRAWN ? <Badge tone="red">{counts.WITHDRAWN} withdrawn</Badge> : null}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {rows === null && !error ? (
            <p className="text-[12px] text-slate-ink">Loading applicants…</p>
          ) : null}
          {error ? <InlineError error={error} /> : null}
          {rows !== null && rows.length === 0 ? (
            <EmptyState
              icon="users"
              title="No applications yet"
              description="Students who apply from their jobs page appear here with their score and resume note."
            />
          ) : null}
          {rows !== null && rows.length > 0 ? (
            <ul className="space-y-2.5">
              {rows.map((row) => {
                const withdrawn = row.status === "WITHDRAWN";
                return (
                  <li key={row.applicationId} className="rounded-xl border border-line-soft p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink">{row.name}</p>
                        <p className="text-[11px] text-slate-ink">
                          {row.rollNumber}
                          {row.department ? ` · ${row.department}` : ""}
                          {row.course ? ` · ${row.course}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular text-[14px] font-bold text-teal-deep">
                          {row.matchScore === null ? "—" : `${row.matchScore}%`}
                        </p>
                        <p className="text-[10px] text-muted">match at apply</p>
                      </div>
                    </div>

                    {row.coverNote ? (
                      <p className="mt-2 rounded-lg bg-mist px-2.5 py-1.5 text-[11.5px] leading-relaxed text-slate-ink">
                        {row.coverNote}
                      </p>
                    ) : null}

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5">
                      <div className="flex items-center gap-2">
                        <StatusPill status={row.status} />
                        <span className="text-[10.5px] text-muted">applied {row.appliedLabel}</span>
                      </div>
                      {canManage && !withdrawn ? (
                        <div className="flex items-center gap-1.5">
                          <label htmlFor={`status-${row.applicationId}`} className="sr-only">
                            Status for {row.name}
                          </label>
                          <select
                            id={`status-${row.applicationId}`}
                            value={row.status}
                            disabled={busyId === row.applicationId}
                            onChange={(event) => changeStatus(row.applicationId, event.target.value)}
                            className="h-8 rounded-lg border border-line bg-white px-2 text-[11.5px] font-semibold text-ink outline-none focus:border-teal focus:ring-4 focus:ring-teal/15 disabled:opacity-60"
                          >
                            {APPLICATION_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {status.charAt(0) + status.slice(1).toLowerCase()}
                              </option>
                            ))}
                          </select>
                          {row.status !== "JOINED" ? (
                            <button
                              type="button"
                              onClick={() => changeStatus(row.applicationId, "JOINED")}
                              disabled={busyId === row.applicationId}
                              className="inline-flex h-8 items-center rounded-lg bg-teal px-2.5 text-[11px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
                            >
                              Mark placed
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        <footer className="border-t border-line-soft px-5 py-3">
          <p className="text-[10.5px] leading-relaxed text-muted">
            Students are notified on every status change. Marking a student placed records the
            offer as joined and keeps the drive history for reporting.
          </p>
        </footer>
      </section>
    </div>
  );
}

export function PlacementDriveList({
  rows,
  canManage,
}: {
  rows: PlacementDrive[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<PlacementDrive | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleOpen(drive: PlacementDrive) {
    setBusyId(drive.id);
    setError(null);
    try {
      await patchJson(`/api/v1/college/placements/${drive.id}`, { isOpen: !drive.isOpen });
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not update the drive.");
    } finally {
      setBusyId(null);
    }
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="briefcase"
        title="No drives match this view"
        description="Publish a job or internship with the form on the right, or clear the filters to see the ones already posted."
        action={
          <a
            href="#new-drive"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
          >
            <Icon name="plus" className="h-3.5 w-3.5" /> New drive
          </a>
        }
      />
    );
  }

  return (
    <div>
      <ul className="space-y-2.5">
        {rows.map((drive) => {
          const shortlistPercent =
            drive.applications === 0 ? 0 : (drive.shortlisted / drive.applications) * 100;
          const expired = drive.isOpen && drive.daysLeft !== null && drive.daysLeft < 0;
          const status = !drive.isOpen ? "Closed" : expired ? "Expired" : "Open";
          return (
            <li
              key={drive.id}
              className="rounded-2xl border border-line-soft bg-white p-3.5 transition hover:border-teal/35"
            >
              <div className="flex flex-wrap items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-[14px] font-bold text-white">
                  {drive.company[0]?.toUpperCase() ?? "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-ink">{drive.title}</p>
                    <StatusPill status={status} />
                    {!expired && drive.daysLeft !== null && drive.daysLeft >= 0 && drive.daysLeft <= 7 ? (
                      <Badge tone="amber">
                        {drive.daysLeft === 0 ? "Closes today" : `${drive.daysLeft} days left`}
                      </Badge>
                    ) : null}
                  </div>
                  <DriveMeta drive={drive} />
                  <p className="mt-0.5 text-[11px] text-slate-ink">{deadlineText(drive)}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Progress
                      value={shortlistPercent}
                      height="h-1.5"
                      className="flex-1"
                      tone={drive.isOpen ? "teal" : "ink"}
                    />
                    <span className="whitespace-nowrap text-[10.5px] font-medium text-slate-ink">
                      {drive.shortlisted}/{drive.applications} shortlisted
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge tone="grey">{drive.applications} applied</Badge>
                    {drive.interview > 0 ? (
                      <Badge tone="blue">{drive.interview} interview</Badge>
                    ) : null}
                    {drive.offered > 0 ? <Badge tone="teal">{drive.offered} offered</Badge> : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelected(drive)}
                    className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
                  >
                    Applicants
                  </button>
                  {canManage ? (
                    <button
                      type="button"
                      onClick={() => toggleOpen(drive)}
                      disabled={busyId === drive.id}
                      className={cx(
                        "inline-flex h-8 items-center rounded-lg border px-2.5 text-[11.5px] font-semibold transition disabled:opacity-60",
                        drive.isOpen
                          ? "border-line text-slate-ink hover:bg-mist"
                          : "border-teal/40 bg-teal-tint text-teal-deep hover:bg-teal-tint",
                      )}
                    >
                      {busyId === drive.id ? "Saving…" : drive.isOpen ? "Close" : "Reopen"}
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <InlineError error={error} />

      {selected ? (
        <ApplicantPanel
          drive={selected}
          canManage={canManage}
          onClose={() => setSelected(null)}
          onChanged={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
