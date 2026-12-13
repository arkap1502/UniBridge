"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Badge, Progress } from "@/components/app/ui";
import { patchJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";

export type RoadmapMilestoneItem = {
  id: string;
  stage: number;
  stageTitle: string;
  title: string;
  description: string;
  skills: string[];
  activity: string | null;
  expectedResult: string | null;
  completionCriteria: string;
  estimatedHours: number | null;
  status: string;
  evidence: string | null;
  completedAt: string | null;
  resource: { slug: string; title: string; provider: string; url: string; free: boolean | null } | null;
};

const STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  NEEDS_IMPROVEMENT: "Needs improvement",
};

const STATUS_TONE: Record<string, "grey" | "blue" | "green" | "amber"> = {
  NOT_STARTED: "grey",
  IN_PROGRESS: "blue",
  COMPLETED: "green",
  NEEDS_IMPROVEMENT: "amber",
};

/**
 * Milestones are completed only with a note or a link. The button stays
 * disabled until the evidence is long enough, which mirrors the server rule.
 */
export function RoadmapBoard({ milestones }: { milestones: RoadmapMilestoneItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(milestones);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [evidence, setEvidence] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function update(id: string, status: string, note?: string) {
    setBusyId(id);
    setError(null);
    try {
      await patchJson(`/api/v1/student/career/roadmap/milestones/${id}`, {
        status,
        evidence: note,
      });
      setItems((current) =>
        current.map((row) =>
          row.id === id
            ? {
                ...row,
                status,
                evidence: note ?? row.evidence,
                completedAt: status === "COMPLETED" ? new Date().toISOString() : null,
              }
            : row,
        ),
      );
      setOpenId(null);
      setEvidence("");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not update the milestone.");
    } finally {
      setBusyId(null);
    }
  }

  const stages = [...new Set(items.map((row) => row.stage))].sort((a, b) => a - b);

  return (
    <div className="mt-4 space-y-4">
      {stages.map((stage) => {
        const rows = items.filter((row) => row.stage === stage);
        const done = rows.filter((row) => row.status === "COMPLETED").length;
        return (
          <section key={stage} className="rounded-xl border border-line-soft">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-tint text-[11px] font-bold text-teal-deep">
                  {stage}
                </span>
                <h3 className="text-[12.5px] font-bold text-ink">{rows[0]?.stageTitle ?? "Stage"}</h3>
              </div>
              <span className="text-[10.5px] text-slate-ink">{done}/{rows.length} done</span>
            </header>
            <ul className="divide-y divide-line-soft">
              {rows.map((row) => {
                const completed = row.status === "COMPLETED";
                return (
                  <li key={row.id} className="px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className={cx("text-[12.5px] font-semibold", completed ? "text-slate-ink line-through" : "text-ink")}>
                            {row.title}
                          </p>
                          <Badge tone={STATUS_TONE[row.status] ?? "grey"}>{STATUS_LABEL[row.status] ?? row.status}</Badge>
                          {row.estimatedHours ? (
                            <span className="text-[10px] text-muted">about {row.estimatedHours} h</span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">{row.description}</p>

                        {row.activity ? (
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">
                            <span className="font-semibold text-ink">Activity: </span>{row.activity}
                          </p>
                        ) : null}
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-ink">
                          <span className="font-semibold text-ink">Done when: </span>{row.completionCriteria}
                        </p>

                        {row.skills.length > 0 ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {row.skills.map((skill) => (
                              <Badge key={skill} tone="grey">{skill}</Badge>
                            ))}
                          </div>
                        ) : null}

                        {row.resource ? (
                          <a
                            href={row.resource.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-deep hover:underline"
                          >
                            <Icon name="bookOpen" className="h-3 w-3" />
                            {row.resource.title} · {row.resource.provider}
                            {row.resource.free === true ? " · free" : row.resource.free === false ? " · paid" : ""}
                            <Icon name="arrowUpRight" className="h-3 w-3" />
                          </a>
                        ) : null}

                        {row.evidence ? (
                          <p className="mt-1.5 rounded-lg bg-mist px-2 py-1 text-[10.5px] leading-relaxed text-slate-ink">
                            <span className="font-semibold">Evidence: </span>{row.evidence}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {!completed ? (
                          <>
                            {row.status === "NOT_STARTED" || row.status === "NEEDS_IMPROVEMENT" ? (
                              <button
                                type="button"
                                onClick={() => update(row.id, "IN_PROGRESS")}
                                disabled={busyId === row.id}
                                className="inline-flex h-7 items-center rounded-lg border border-line px-2 text-[11px] font-semibold text-ink transition hover:bg-mist disabled:opacity-60"
                              >
                                Start
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => {
                                setOpenId(openId === row.id ? null : row.id);
                                setEvidence("");
                              }}
                              disabled={busyId === row.id}
                              className="inline-flex h-7 items-center gap-1 rounded-lg bg-teal px-2 text-[11px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
                            >
                              <Icon name="check" className="h-3 w-3" /> Mark done
                            </button>
                            {row.status === "IN_PROGRESS" ? (
                              <button
                                type="button"
                                onClick={() => update(row.id, "NEEDS_IMPROVEMENT", "Needs more practice.")}
                                disabled={busyId === row.id}
                                className="inline-flex h-7 items-center rounded-lg border border-line px-2 text-[11px] font-semibold text-slate-ink transition hover:bg-mist disabled:opacity-60"
                              >
                                Needs work
                              </button>
                            ) : null}
                          </>
                        ) : (
                          <Badge tone="green">
                            <Icon name="checkCircle" className="h-3 w-3" /> Done
                          </Badge>
                        )}
                      </div>
                    </div>

                    {openId === row.id ? (
                      <div className="mt-2 rounded-xl border border-teal/30 bg-teal-tint/30 p-2.5">
                        <label htmlFor={`evidence-${row.id}`} className="text-[11px] font-semibold text-ink">
                          Evidence: a short note or a link
                        </label>
                        <textarea
                          id={`evidence-${row.id}`}
                          value={evidence}
                          onChange={(event) => setEvidence(event.target.value)}
                          rows={2}
                          maxLength={500}
                          placeholder="e.g. Finished the join exercise and pushed it to github.com/…"
                          className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11.5px] text-ink outline-none focus:border-teal"
                        />
                        <div className="mt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => update(row.id, "COMPLETED", evidence)}
                            disabled={busyId === row.id || evidence.trim().length < 10}
                            className="inline-flex h-8 items-center rounded-lg bg-teal px-3 text-[11.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-50"
                          >
                            {busyId === row.id ? "Saving…" : "Save and complete"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenId(null)}
                            className="text-[11px] font-semibold text-slate-ink"
                          >
                            Cancel
                          </button>
                          <span className="text-[10px] text-muted">
                            {evidence.trim().length < 10 ? "At least 10 characters" : `${evidence.trim().length}/500`}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {error ? <p className="text-[11px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}

export function RoadmapProgressBar({ percent }: { percent: number }) {
  return <Progress value={percent} />;
}
