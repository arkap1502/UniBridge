import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { DailyQuiz } from "@/components/app/daily-quiz";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { dailyTest, topicMastery } from "@/lib/app-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Daily test" };
export const dynamic = "force-dynamic";

export default async function DailyTestPage() {
  const viewer = await requireStudent();
  const weak = topicMastery[0];

  return (
    <>
      <PageHeader
        eyebrow="Daily practice"
        title="Today's test"
        description="Ten questions on SQL joins, chosen because this is your weakest topic this week."
        initials={viewer.initials}
        actions={<Badge tone="teal">Day 13 streak</Badge>}
      />

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.65fr_1fr]">
        <DailyQuiz />

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="This session" icon="target" />
            <dl className="mt-3 space-y-2.5">
              {[
                { label: "Subject", value: dailyTest.subject },
                { label: "Questions", value: `${dailyTest.total} in the set` },
                { label: "Resuming at", value: `Question ${dailyTest.answered + 1}` },
                { label: "Time limit", value: "15 minutes" },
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
            <div className="mt-4 rounded-xl bg-mist px-3 py-2.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold text-ink">Set progress</span>
                <span className="tabular text-slate-ink">
                  {dailyTest.answered}/{dailyTest.total}
                </span>
              </div>
              <Progress value={(dailyTest.answered / dailyTest.total) * 100} className="mt-2" />
            </div>
          </Panel>

          {weak ? (
            <Panel>
              <PanelHeader
                title="Why this topic"
                description={`${weak.topic} is at ${weak.score}% — the lowest of your six tracked topics.`}
                icon="trending"
              />
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="amber">Weak topic</Badge>
                <Badge tone="green">+12 in 2 weeks</Badge>
              </div>
              <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-slate-ink">
                <li className="flex gap-2">
                  <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-teal-deep" />
                  Two more sets this week should clear the 70% threshold.
                </li>
                <li className="flex gap-2">
                  <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-teal-deep" />
                  Watch “Joins, step by step” before the next attempt.
                </li>
              </ul>
            </Panel>
          ) : null}

          <Panel className="bg-ink text-white">
            <div className="flex items-start gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-teal">
                <Icon name="sparkles" className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12.5px] font-semibold">Focus mode</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-white/60">
                  One question at a time. Answers stay hidden until you finish the set.
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </section>
    </>
  );
}
