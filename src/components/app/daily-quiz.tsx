"use client";

import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Badge, Progress } from "@/components/app/ui";
import { dailyTest } from "@/lib/app-data";
import { cx } from "@/lib/cx";

export function DailyQuiz() {
  const start = dailyTest.answered;
  const [index, setIndex] = useState<number>(start);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});

  const question = dailyTest.questions[index] ?? dailyTest.questions[0];
  const remaining = dailyTest.total - start;
  const answeredNow = Object.keys(answers).length;
  const answeredTotal = start + answeredNow;
  const pct = Math.round((answeredTotal / dailyTest.total) * 100);
  const selected = answers[question.id];
  const isLast = index === dailyTest.total - 1;

  if (finished) {
    return (
      <div className="app-card p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-tint text-teal-deep">
          <Icon name="checkCircle" className="h-6 w-6" />
        </span>
        <h2 className="mt-3 text-[18px] font-bold text-ink">Practice set complete</h2>
        <p className="mx-auto mt-1 max-w-[380px] text-[12.5px] leading-relaxed text-slate-ink">
          You answered {answeredNow} question{answeredNow === 1 ? "" : "s"} in this run. Your score
          and weak topics update as soon as the set is submitted.
        </p>

        <div className="mx-auto mt-4 grid max-w-[320px] grid-cols-2 gap-3">
          <div className="rounded-xl border border-line-soft p-3">
            <p className="tabular text-[22px] font-bold text-ink">{answeredTotal}</p>
            <p className="mt-0.5 text-[11px] text-slate-ink">of {dailyTest.total} answered</p>
          </div>
          <div className="rounded-xl border border-line-soft p-3">
            <p className="tabular text-[22px] font-bold text-ink">~5 min</p>
            <p className="mt-0.5 text-[11px] text-slate-ink">time on task</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFinished(false);
              setIndex(start);
              setAnswers({});
              setFlagged({});
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
          >
            <Icon name="clipboard" className="h-3.5 w-3.5" /> Try again
          </button>
          <a
            href="/progress"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            See my progress <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="app-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
            {dailyTest.topic}
          </p>
          <h2 className="mt-1 text-[16px] font-bold text-ink">
            Question {index + 1} of {dailyTest.total}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-semibold text-slate-ink">
            <Icon name="clock" className="h-3.5 w-3.5" /> {dailyTest.secondsLeft / 60 > 1
              ? `${Math.floor(dailyTest.secondsLeft / 60)}:${String(dailyTest.secondsLeft % 60).padStart(2, "0")}`
              : "0:42"}
          </span>
          <button
            type="button"
            onClick={() => setFlagged((prev) => ({ ...prev, [question.id]: !prev[question.id] }))}
            aria-pressed={Boolean(flagged[question.id])}
            className={cx(
              "inline-flex h-[30px] items-center gap-1 rounded-lg border px-2.5 text-[11.5px] font-semibold transition",
              flagged[question.id]
                ? "border-amber/50 bg-amber-tint text-[#92400e]"
                : "border-line bg-white text-slate-ink hover:bg-mist",
            )}
          >
            <Icon name="star" className="h-3.5 w-3.5" />
            {flagged[question.id] ? "Flagged" : "Flag"}
          </button>
        </div>
      </div>

      <Progress value={pct} className="mt-4" />
      <div className="mt-2 flex items-center justify-between text-[11.5px] text-slate-ink">
        <span>
          {answeredTotal} of {dailyTest.total} answered
        </span>
        <span>{remaining} left in this set</span>
      </div>

      <p className="mt-5 text-[15px] leading-relaxed font-semibold text-ink">{question.prompt}</p>

      <div className="mt-4 space-y-2">
        {question.options.map((option, optionIndex) => {
          const active = selected === optionIndex;
          return (
            <button
              key={option}
              type="button"
              onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: optionIndex }))}
              aria-pressed={active}
              className={cx(
                "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] transition",
                active
                  ? "border-teal bg-teal-tint/70 font-semibold text-ink shadow-[0_10px_24px_-22px_rgba(14,165,164,0.9)]"
                  : "border-line bg-white font-medium text-slate-ink hover:border-teal/40 hover:bg-mist/60",
              )}
            >
              <span
                className={cx(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold",
                  active ? "border-teal bg-teal text-white" : "border-line text-slate-ink",
                )}
              >
                {String.fromCharCode(65 + optionIndex)}
              </span>
              {option}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
        <button
          type="button"
          onClick={() => setIndex((value) => Math.max(start, value - 1))}
          disabled={index === start}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" /> Back
        </button>

        <div className="flex items-center gap-1.5">
          {dailyTest.questions.map((item, dotIndex) => (
            <span
              key={item.id}
              className={cx(
                "h-1.5 rounded-full transition-all",
                dotIndex === index
                  ? "w-5 bg-teal"
                  : dotIndex < index
                    ? "w-1.5 bg-teal/50"
                    : "w-1.5 bg-line",
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isLast) {
              setFinished(true);
              return;
            }
            setIndex((value) => Math.min(dailyTest.total - 1, value + 1));
          }}
          disabled={selected === undefined && !isLast}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLast ? "Finish set" : "Next question"}
          <Icon name="arrowRight" className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
        <Icon name="lock" className="h-3 w-3" />
        Answers are saved only when you finish the set.
        <Badge tone="grey" className="ml-auto">
          Auto-saved
        </Badge>
      </p>
    </div>
  );
}
