"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, deleteJson, patchJson, postJson } from "@/lib/client/api";
import type { JobAlertRow } from "@/lib/student/job-alerts";

const WORK_MODES = ["REMOTE", "HYBRID", "ONSITE"] as const;
const EMPLOYMENT = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"] as const;
const EXPERIENCE = ["INTERNSHIP", "FRESHER", "ENTRY", "ASSOCIATE", "MID", "SENIOR"] as const;

function label(value: string) {
  return value === "FULL_TIME"
    ? "Full-time"
    : value === "PART_TIME"
      ? "Part-time"
      : value.charAt(0) + value.slice(1).toLowerCase();
}

export function JobAlertManager({ initial }: { initial: JobAlertRow[] }) {
  const router = useRouter();
  const [alerts, setAlerts] = useState(initial);
  const [open, setOpen] = useState(initial.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    keywords: "",
    location: "",
    domain: "",
    workMode: "",
    employmentType: "",
    experienceLevel: "",
    frequency: "WEEKLY",
  });

  function field(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/v1/student/job-alerts", {
        name: form.name,
        keywords: form.keywords || undefined,
        location: form.location || undefined,
        domain: form.domain || undefined,
        workMode: form.workMode || undefined,
        employmentType: form.employmentType || undefined,
        experienceLevel: form.experienceLevel || undefined,
        frequency: form.frequency,
      });
      setOpen(false);
      setForm({
        name: "",
        keywords: "",
        location: "",
        domain: "",
        workMode: "",
        employmentType: "",
        experienceLevel: "",
        frequency: "WEEKLY",
      });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not create the alert.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(alert: JobAlertRow) {
    setBusy(true);
    try {
      await patchJson(`/api/v1/student/job-alerts/${alert.id}`, { enabled: !alert.enabled });
      setAlerts((rows) =>
        rows.map((row) => (row.id === alert.id ? { ...row, enabled: !row.enabled } : row)),
      );
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not update the alert.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(alert: JobAlertRow) {
    setBusy(true);
    try {
      await deleteJson(`/api/v1/student/job-alerts/${alert.id}`);
      setAlerts((rows) => rows.filter((row) => row.id !== alert.id));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not delete the alert.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}

      {alerts.length === 0 && !open ? (
        <p className="text-[12.5px] text-slate-ink">
          You have no job alerts yet. Create one to keep a search ready.
        </p>
      ) : null}

      {alerts.map((alert) => (
        <div
          key={alert.id}
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-white p-4"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[13px] font-semibold text-ink">{alert.name}</p>
              <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] font-semibold text-slate-ink">
                {alert.frequency === "DAILY" ? "Daily" : "Weekly"}
              </span>
              <span
                className={
                  alert.enabled
                    ? "rounded-full bg-teal-tint px-2 py-0.5 text-[10.5px] font-semibold text-teal-deep"
                    : "rounded-full bg-mist px-2 py-0.5 text-[10.5px] font-semibold text-slate-ink"
                }
              >
                {alert.enabled ? "On" : "Off"}
              </span>
            </div>
            <p className="mt-1 text-[11.5px] text-slate-ink">
              {[alert.keywords, alert.domain, alert.location, alert.workMode, alert.employmentType]
                .filter(Boolean)
                .join(" · ") || "Any role"}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              {alert.enabled
                ? `${alert.matches} matching role${alert.matches === 1 ? "" : "s"} in your college`
                : "Paused"}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => toggle(alert)}
              className="rounded-lg border border-line px-2.5 py-1.5 text-[11.5px] font-semibold text-ink hover:bg-mist disabled:opacity-50"
            >
              {alert.enabled ? "Pause" : "Enable"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => remove(alert)}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11.5px] font-semibold text-danger hover:bg-danger-tint disabled:opacity-50"
            >
              <Icon name="trash" className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        </div>
      ))}

      {open ? (
        <div className="rounded-xl border border-line bg-white p-4">
          <p className="text-[13px] font-bold text-ink">New alert</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-[11.5px] font-semibold text-ink">
              Name
              <input
                value={form.name}
                onChange={(event) => field("name", event.target.value)}
                placeholder="Remote Python internships"
                className="mt-1 h-9 w-full rounded-lg border border-line px-2.5 text-[12px] font-normal"
              />
            </label>
            <label className="block text-[11.5px] font-semibold text-ink">
              Keywords
              <input
                value={form.keywords}
                onChange={(event) => field("keywords", event.target.value)}
                placeholder="Python developer"
                className="mt-1 h-9 w-full rounded-lg border border-line px-2.5 text-[12px] font-normal"
              />
            </label>
            <label className="block text-[11.5px] font-semibold text-ink">
              Location
              <input
                value={form.location}
                onChange={(event) => field("location", event.target.value)}
                placeholder="Kolkata"
                className="mt-1 h-9 w-full rounded-lg border border-line px-2.5 text-[12px] font-normal"
              />
            </label>
            <label className="block text-[11.5px] font-semibold text-ink">
              Domain
              <input
                value={form.domain}
                onChange={(event) => field("domain", event.target.value)}
                placeholder="Cybersecurity"
                className="mt-1 h-9 w-full rounded-lg border border-line px-2.5 text-[12px] font-normal"
              />
            </label>
            <Select label="Work mode" value={form.workMode} onChange={(value) => field("workMode", value)} values={WORK_MODES} />
            <Select label="Employment" value={form.employmentType} onChange={(value) => field("employmentType", value)} values={EMPLOYMENT} />
            <Select label="Experience" value={form.experienceLevel} onChange={(value) => field("experienceLevel", value)} values={EXPERIENCE} />
            <label className="block text-[11.5px] font-semibold text-ink">
              Frequency
              <select
                value={form.frequency}
                onChange={(event) => field("frequency", event.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] font-normal"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
              </select>
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <Button type="button" onClick={create} disabled={busy || form.name.trim().length < 2}>
              {busy ? "Saving…" : "Create alert"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
          <p className="mt-2 text-[11px] text-muted">
            Alerts are checked when you open them. Scheduled email needs a cron job with
            CRON_SECRET; until that is configured, notifications stay in the app.
          </p>
        </div>
      ) : (
        <Button type="button" onClick={() => setOpen(true)}>
          <Icon name="plus" className="h-4 w-4" /> New alert
        </Button>
      )}
    </div>
  );
}

function Select({
  label: text,
  value,
  values,
  onChange,
}: {
  label: string;
  value: string;
  values: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-[11.5px] font-semibold text-ink">
      {text}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] font-normal"
      >
        <option value="">Any</option>
        {values.map((option) => (
          <option key={option} value={option}>
            {label(option)}
          </option>
        ))}
      </select>
    </label>
  );
}
