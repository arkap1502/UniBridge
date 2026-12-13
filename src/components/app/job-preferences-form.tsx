"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, putJson } from "@/lib/client/api";

const WORK_MODES = ["REMOTE", "HYBRID", "ONSITE"] as const;
const EMPLOYMENT = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"] as const;

export function JobPreferencesForm({
  initial,
}: {
  initial: {
    domains: string[];
    locations: string[];
    workModes: string[];
    employmentTypes: string[];
    minMatch: number | null;
  };
}) {
  const [domains, setDomains] = useState(initial.domains.join(", "));
  const [locations, setLocations] = useState(initial.locations.join(", "));
  const [workModes, setWorkModes] = useState<string[]>(initial.workModes);
  const [employmentTypes, setEmploymentTypes] = useState<string[]>(initial.employmentTypes);
  const [minMatch, setMinMatch] = useState(initial.minMatch ?? 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggle(value: string, list: string[], set: (next: string[]) => void) {
    set(list.includes(value) ? list.filter((row) => row !== value) : [...list, value]);
  }

  async function save() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await putJson("/api/v1/student/job-preferences", {
        domains: domains.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 8),
        locations: locations.split(",").map((value) => value.trim()).filter(Boolean).slice(0, 8),
        workModes,
        employmentTypes,
        minMatch: minMatch > 0 ? minMatch : null,
      });
      setMessage("Preferences saved. Your match score uses your first location and work mode.");
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save preferences.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {message ? <Alert tone="success">{message}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[11.5px] font-semibold text-ink">
          Domains
          <input
            value={domains}
            onChange={(event) => setDomains(event.target.value)}
            placeholder="Software, Data"
            className="mt-1 h-9 w-full rounded-lg border border-line px-2.5 text-[12px] font-normal"
          />
          <span className="mt-1 block text-[10.5px] font-normal text-muted">Separate with commas.</span>
        </label>
        <label className="block text-[11.5px] font-semibold text-ink">
          Locations
          <input
            value={locations}
            onChange={(event) => setLocations(event.target.value)}
            placeholder="Kolkata, Remote"
            className="mt-1 h-9 w-full rounded-lg border border-line px-2.5 text-[12px] font-normal"
          />
          <span className="mt-1 block text-[10.5px] font-normal text-muted">The first one feeds your match score.</span>
        </label>
      </div>

      <fieldset>
        <legend className="text-[11.5px] font-semibold text-ink">Work modes</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {WORK_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={workModes.includes(mode)}
              onClick={() => toggle(mode, workModes, setWorkModes)}
              className={
                workModes.includes(mode)
                  ? "rounded-full border border-ink bg-ink px-3 py-1.5 text-[11.5px] font-semibold text-white"
                  : "rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-ink"
              }
            >
              {mode.charAt(0) + mode.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-[11.5px] font-semibold text-ink">Employment types</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {EMPLOYMENT.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={employmentTypes.includes(type)}
              onClick={() => toggle(type, employmentTypes, setEmploymentTypes)}
              className={
                employmentTypes.includes(type)
                  ? "rounded-full border border-ink bg-ink px-3 py-1.5 text-[11.5px] font-semibold text-white"
                  : "rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-slate-ink"
              }
            >
              {type === "FULL_TIME" ? "Full-time" : type === "PART_TIME" ? "Part-time" : type.charAt(0) + type.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block max-w-[260px] text-[11.5px] font-semibold text-ink">
        Minimum match: {minMatch > 0 ? `${minMatch}%` : "Any"}
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={minMatch}
          onChange={(event) => setMinMatch(Number(event.target.value))}
          className="mt-2 w-full accent-teal"
        />
      </label>

      <Button type="button" onClick={save} disabled={busy}>
        {busy ? "Saving…" : "Save preferences"}
      </Button>
    </div>
  );
}
