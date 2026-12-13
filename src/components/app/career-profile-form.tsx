"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { putJson, RequestError } from "@/lib/client/api";

type RoleOption = { slug: string; name: string; domain: string };

export function CareerProfileForm({
  roles,
  initial,
}: {
  roles: RoleOption[];
  initial: { goal: string; interests: string; targetRoleIds: string[] };
}) {
  const router = useRouter();
  const [goal, setGoal] = useState(initial.goal);
  const [interests, setInterests] = useState(initial.interests);
  const [targets, setTargets] = useState<string[]>(initial.targetRoleIds);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggle(slug: string) {
    setTargets((current) =>
      current.includes(slug)
        ? current.filter((row) => row !== slug)
        : current.length >= 5
          ? current
          : [...current, slug],
    );
    setMessage(null);
  }

  async function save() {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      await putJson("/api/v1/student/career/profile", {
        targetRoleIds: targets,
        goal: goal.trim() || undefined,
        interests: interests
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
          .slice(0, 10),
      });
      setMessage("Saved. Recommendations and readiness use this now.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not save your profile.");
    } finally {
      setPending(false);
    }
  }

  const groups = [...new Set(roles.map((role) => role.domain))];

  return (
    <div className="mt-3 space-y-3">
      <div>
        <label htmlFor="career-goal" className="text-[11px] font-semibold text-ink">
          Career goal
        </label>
        <input
          id="career-goal"
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
          maxLength={300}
          placeholder="e.g. Become a security analyst in Kolkata within a year"
          className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none focus:border-teal"
        />
      </div>

      <div>
        <label htmlFor="career-interests" className="text-[11px] font-semibold text-ink">
          Interests (comma separated)
        </label>
        <input
          id="career-interests"
          value={interests}
          onChange={(event) => setInterests(event.target.value)}
          maxLength={200}
          placeholder="Security, data, cloud"
          className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none focus:border-teal"
        />
      </div>

      <div>
        <p className="text-[11px] font-semibold text-ink">
          Target roles · {targets.length} of 5 chosen
        </p>
        <p className="mt-0.5 text-[10.5px] text-muted">
          The first chosen role drives the dashboard readiness and roadmap.
        </p>
        <div className="mt-2 space-y-2.5">
          {groups.map((group) => (
            <div key={group}>
              <p className="text-[10px] font-semibold tracking-[0.08em] text-slate-ink uppercase">{group}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {roles
                  .filter((role) => role.domain === group)
                  .map((role) => {
                    const active = targets.includes(role.slug);
                    return (
                      <button
                        key={role.slug}
                        type="button"
                        onClick={() => toggle(role.slug)}
                        aria-pressed={active}
                        className={
                          active
                            ? "rounded-full border border-teal bg-teal px-2.5 py-1 text-[11px] font-semibold text-white"
                            : "rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-slate-ink hover:border-teal/40"
                        }
                      >
                        {role.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={save}
        disabled={pending}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
      >
        <Icon name="check" className="h-3.5 w-3.5" /> {pending ? "Saving…" : "Save career profile"}
      </button>
      {message ? <p className="text-[11px] font-medium text-teal-deep">{message}</p> : null}
      {error ? <p className="text-[11px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}
