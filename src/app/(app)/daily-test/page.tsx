import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { DailyQuiz } from "@/components/app/daily-quiz";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader } from "@/components/app/ui";
import { getDailyTest } from "@/lib/student/daily-test";
import { getProgressSummary } from "@/lib/student/progress";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Daily test" };
export const dynamic = "force-dynamic";

export default async function DailyTestPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const domain =
    viewer.context.student?.domain ??
    (await getProgressSummary(userId).catch(() => null))?.student.domain ??
    "Information Technology";

  let test = null;
  let error: string | null = null;
  if (userId !== "preview") {
    try {
      test = await getDailyTest(userId, domain);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Could not load today's test.";
    }
  }

  const progress = userId !== "preview" ? await getProgressSummary(userId).catch(() => null) : null;
  const weak = progress?.topicMastery[0] ?? null;

  return (
    <>
      <PageHeader
        eyebrow="Daily practice"
        title="Today's test"
        description={`Ten questions from ${domain}, fixed for today once you open them.`}
        initials={viewer.initials}
        actions={
          <Badge tone="amber">
            {progress?.streakDays ?? 0} day{progress?.streakDays === 1 ? "" : "s"} streak
          </Badge>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.65fr_1fr]">
        {error ? (
          <Panel>
            <p className="text-[13px] font-semibold text-ink">Today&apos;s test is not available</p>
            <p className="mt-1 text-[12px] leading-relaxed text-slate-ink">{error}</p>
            <a
              href="/daily-test"
              className="mt-3 inline-flex h-9 items-center rounded-lg bg-teal px-3 text-[12px] font-semibold text-white"
            >
              Try again
            </a>
          </Panel>
        ) : test ? (
          <DailyQuiz
            attemptId={test.attemptId}
            domain={test.domain}
            date={test.date}
            submitted={test.submitted}
            questions={test.questions}
            result={test.result}
          />
        ) : (
          <Panel>
            <p className="text-[13px] font-semibold text-ink">Sign in to take the daily test</p>
            <p className="mt-1 text-[12px] text-slate-ink">
              Tests are only available to approved students.
            </p>
          </Panel>
        )}

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="This session" icon="target" />
            <dl className="mt-3 space-y-2.5">
              {[
                { label: "Subject", value: test?.domain ?? domain },
                { label: "Questions", value: test ? `${test.total} in the set` : "—" },
                {
                  label: "Status",
                  value: test ? (test.submitted ? "Submitted" : "In progress") : "Not started",
                },
                {
                  label: "Your streak",
                  value: `${progress?.streakDays ?? 0} day${progress?.streakDays === 1 ? "" : "s"}`,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-2 border-b border-line-soft pb-2 last:border-0 last:pb-0"
                >
                  <dt className="text-[11.5px] text-slate-ink">{row.label}</dt>
                  <dd className="text-right text-[12px] font-semibold text-ink">{row.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          {weak ? (
            <Panel>
              <PanelHeader
                title="Why this topic"
                description={`${weak.topic} is at ${weak.score}% — one of your weakest topics.`}
                icon="trending"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="amber">Weak topic</Badge>
                <Badge tone="grey">
                  {weak.correct} of {weak.attempted} correct
                </Badge>
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
                Keep the streak going. Two more sets this week should clear the 70% threshold.
              </p>
            </Panel>
          ) : null}

          <Panel className="bg-ink text-white">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-teal">
                <Icon name="sparkles" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold">Scores are server-side</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-white/60">
                  Correct answers never reach the browser before you submit. You can submit only
                  once per day.
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </section>
    </>
  );
}
