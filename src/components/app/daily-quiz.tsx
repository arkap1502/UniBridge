"use client";

import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Badge, Progress } from "@/components/app/ui";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, postJson } from "@/lib/client/api";
import { cx } from "@/lib/cx";

type Option = { id: string; text: string };

export type QuizQuestion = {
  id: string;
  topic: string | null;
  prompt: string;
  options: Option[];
};

export type QuizResult = {
  score: number;
  total: number;
  percentage: number;
  answers: {
    questionId: string;
    chosen: string | null;
    isCorrect: boolean;
    correctOption: string;
    explanation: string | null;
  }[];
};

type Props = {
  attemptId: string;
  domain: string;
  date: string;
  questions: QuizQuestion[];
  submitted: boolean;
  result: QuizResult | null;
};

export function DailyQuiz({ attemptId, domain, date, questions, submitted, result }: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [final, setFinal] = useState<QuizResult | null>(result);
  const [startedAt] = useState(() => Date.now());

  if (questions.length === 0) {
    return (
      <div className="app-card p-6 text-center">
        <p className="text-[14px] font-semibold text-ink">No questions for your domain yet</p>
        <p className="mx-auto mt-1 max-w-[380px] text-[12.5px] leading-relaxed text-slate-ink">
          Your college has not added questions for {domain}. Ask your faculty to publish a set, then
          come back.
        </p>
      </div>
    );
  }

  if (final) {
    return (
      <div className="app-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.14em] text-teal-deep uppercase">
              Result · {date}
            </p>
            <h2 className="mt-1 text-[18px] font-bold text-ink">
              {final.score} of {final.total} correct
            </h2>
          </div>
          <Badge tone={final.percentage >= 80 ? "green" : final.percentage >= 60 ? "blue" : "amber"}>
            {final.percentage}%
          </Badge>
        </div>
        <Progress value={final.percentage} className="mt-3" />

        <ol className="mt-5 space-y-3">
          {questions.map((question) => {
            const answer = final.answers.find((row) => row.questionId === question.id);
            const correct = answer?.isCorrect ?? false;
            const correctText =
              question.options.find((option) => option.id === answer?.correctOption)?.text ??
              answer?.correctOption ??
              "";
            const chosenText =
              question.options.find((option) => option.id === answer?.chosen)?.text ?? "No answer";
            return (
              <li
                key={question.id}
                className={cx(
                  "rounded-xl border p-3.5",
                  correct ? "border-positive/30 bg-[#f0fdf4]/60" : "border-amber/40 bg-amber-tint/40",
                )}
              >
                <p className="text-[12.5px] leading-relaxed font-semibold text-ink">{question.prompt}</p>
                <p className="mt-1.5 text-[11.5px] text-slate-ink">
                  Your answer: <span className="font-semibold">{chosenText}</span>
                </p>
                {!correct ? (
                  <p className="mt-0.5 text-[11.5px] text-[#92400e]">
                    Correct answer: <span className="font-semibold">{correctText}</span>
                  </p>
                ) : null}
                {answer?.explanation ? (
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-ink">
                    {answer.explanation}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>

        <div className="mt-5 flex flex-wrap gap-2">
          <a
            href="/progress"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            See my progress <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </a>
          <a
            href="/learn"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
          >
            Revise weak topics
          </a>
        </div>
      </div>
    );
  }

  const question = questions[index]!;
  const answered = Object.keys(answers).length;
  const pct = Math.round((answered / questions.length) * 100);
  const selected = answers[question.id];
  const isLast = index === questions.length - 1;
  const allAnswered = answered === questions.length;

  async function submit() {
    if (!window.confirm("Submit today's test? You cannot change answers after this.")) return;
    setBusy(true);
    setError(null);
    try {
      const payload = await postJson<{
        score: number;
        total: number;
        percentage: number;
        answers: QuizResult["answers"];
      }>("/api/v1/student/daily-test", {
        attemptId,
        durationSec: Math.round((Date.now() - startedAt) / 1000),
        answers: questions.map((item) => ({
          questionId: item.id,
          chosen: answers[item.id] ?? null,
        })),
      });
      setFinal({
        score: payload.score,
        total: payload.total,
        percentage: payload.percentage,
        answers: payload.answers,
      });
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not submit your test.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.14em] text-teal-deep uppercase">
            {question.topic ?? domain}
          </p>
          <h2 className="mt-1 text-[16px] font-bold text-ink">
            Question {index + 1} of {questions.length}
          </h2>
        </div>
        <Badge tone="grey">{submitted ? "Submitted" : "In progress"}</Badge>
      </div>

      <Progress value={pct} className="mt-4" />
      <p className="mt-2 text-[11.5px] text-slate-ink">
        {answered} of {questions.length} answered
      </p>

      <p className="mt-5 text-[15px] leading-relaxed font-semibold text-ink">{question.prompt}</p>

      <div className="mt-4 space-y-2">
        {question.options.map((option, optionIndex) => {
          const active = selected === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: option.id }))}
              aria-pressed={active}
              className={cx(
                "flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] transition",
                active
                  ? "border-teal bg-teal-tint/70 font-semibold text-ink"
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
              {option.text}
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
        <button
          type="button"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          disabled={index === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-180" /> Back
        </button>

        <div className="flex items-center gap-1.5">
          {questions.map((item, dotIndex) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Go to question ${dotIndex + 1}`}
              onClick={() => setIndex(dotIndex)}
              className={cx(
                "h-1.5 rounded-full transition-all",
                dotIndex === index
                  ? "w-5 bg-teal"
                  : answers[item.id]
                    ? "w-1.5 bg-teal/50"
                    : "w-1.5 bg-line",
              )}
            />
          ))}
        </div>

        {isLast || allAnswered ? (
          <Button
            type="button"
            onClick={submit}
            disabled={busy || answered === 0}
            className="h-9 w-auto px-4 text-[12.5px]"
          >
            {busy ? "Submitting…" : "Submit test"}
          </Button>
        ) : (
          <button
            type="button"
            onClick={() => setIndex((value) => Math.min(questions.length - 1, value + 1))}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            Next question <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
        <Icon name="lock" className="h-3 w-3" />
        Answers are scored on the server. Correct answers appear after you submit.
      </p>
    </div>
  );
}
