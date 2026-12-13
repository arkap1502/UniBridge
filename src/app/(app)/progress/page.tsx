import type { Metadata } from "next";

import { MetaItem, PageHeader, SectionHeading } from "@/components/app/app-shell";
import { MiniBars, ScoreTrendChart } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import {
  ActionLink,
  Badge,
  EmptyState,
  Panel,
  PanelHeader,
  Progress,
  StatCard,
  Table,
} from "@/components/app/ui";
import { getProgressSummary, getTestHistory } from "@/lib/student/progress";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Progress" };
export const dynamic = "force-dynamic";

function band(score: number): { label: string; tone: "green" | "blue" | "amber" } {
  if (score >= 80) return { label: "Strong", tone: "green" };
  if (score >= 60) return { label: "Improving", tone: "blue" };
  return { label: "Weak", tone: "amber" };
}

export default async function ProgressPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;

  const hasData = userId !== "preview";
  const [summary, history] = hasData
    ? await Promise.all([
        getProgressSummary(userId).catch(() => null),
        getTestHistory(userId, 10).catch(() => []),
      ])
    : [null, []];

  const practiceMinutes = (summary?.weeklyPractice ?? []).reduce((sum, day) => sum + day.value, 0);
  const practiceGoal = 150;
  const trend = (summary?.scoreTrend ?? [])
    .filter((point) => point.score !== null)
    .map((point) => ({ label: point.label, value: point.score as number }));
  const mastery = summary?.topicMastery ?? [];
  const strong = mastery.filter((topic) => topic.score >= 80).length;
  const weak = mastery.filter((topic) => topic.score < 60).length;

  return (
    <>
      <PageHeader
        eyebrow="Study"
        title="Your progress"
        description="Scores, streaks and topic mastery — the same numbers that drive your job matches."
        initials={viewer.initials}
        actions={
          <ActionLink href="/daily-test" icon="play" tone="primary">
            Practise now
          </ActionLink>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current streak"
          value={`${summary?.streakDays ?? 0} day${summary?.streakDays === 1 ? "" : "s"}`}
          icon="flame"
          tone="amber"
          hint="consecutive test days"
        />
        <StatCard
          label="Average score"
          value={summary?.averageScore != null ? `${summary.averageScore}%` : "—"}
          icon="target"
          hint={summary?.average30Days != null ? `${summary.average30Days}% in 30 days` : "no tests yet"}
        />
        <StatCard
          label="Best score"
          value={summary?.bestScore != null ? `${summary.bestScore}%` : "—"}
          icon="award"
          tone="blue"
          hint={`${summary?.testsTaken ?? 0} tests taken`}
        />
        <StatCard
          label="Practice this week"
          value={`${practiceMinutes} min`}
          icon="clock"
          tone="ink"
          hint={`${Math.round(practiceMinutes / 7)} min a day`}
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader
            title="Average score"
            description="Daily test average, last seven days"
            icon="chart"
            action={
              summary?.average30Days != null ? (
                <Badge tone="blue">{summary.average30Days}% · 30 days</Badge>
              ) : undefined
            }
          />
          <div className="mt-4 h-[240px]">
            {trend.length > 1 ? (
              <ScoreTrendChart data={trend} label="Average score by day" />
            ) : (
              <EmptyState
                icon="chart"
                title="Not enough scores for a chart"
                description="Finish at least two daily tests this week."
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
            <MetaItem icon="clipboard">{summary?.testsTaken ?? 0} submitted tests</MetaItem>
            <MetaItem icon="target">Placement threshold: 70%</MetaItem>
          </div>
        </Panel>

        <Panel className="flex flex-col">
          <PanelHeader
            title="Practice this week"
            description="Minutes per day"
            icon="clock"
            action={
              <Badge tone={practiceMinutes >= practiceGoal ? "green" : "grey"}>
                {Math.round((practiceMinutes / practiceGoal) * 100)}% of goal
              </Badge>
            }
          />
          <div className="mt-4">
            <MiniBars data={summary?.weeklyPractice ?? []} max={40} />
          </div>
          <div className="mt-3 space-y-2 border-t border-line-soft pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-slate-ink">Weekly total</span>
              <span className="tabular text-[13px] font-bold text-ink">
                {practiceMinutes} / {practiceGoal} min
              </span>
            </div>
            <Progress
              value={(practiceMinutes / practiceGoal) * 100}
              height="h-1.5"
              tone={practiceMinutes >= practiceGoal ? "positive" : "teal"}
            />
            <p className="text-[11px] leading-relaxed text-slate-ink">
              {Math.max(practiceGoal - practiceMinutes, 0)} minutes left to hit this week&apos;s goal.
            </p>
          </div>
        </Panel>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Panel>
          <PanelHeader
            title="Topic mastery"
            description={
              mastery.length > 0
                ? `${strong} strong · ${mastery.length - strong - weak} improving · ${weak} weak`
                : "No topic data yet"
            }
            icon="target"
            action={<ActionLink href="/learn">Revise weak topics</ActionLink>}
          />
          {mastery.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                icon="target"
                title="Topic mastery is empty"
                description="Take a daily test that has topics attached."
              />
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {mastery.map((topic) => {
                const level = band(topic.score);
                return (
                  <li key={topic.topic}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[12.5px] font-semibold text-ink">{topic.topic}</span>
                        <Badge tone={level.tone}>{level.label}</Badge>
                      </div>
                      <span className="tabular text-[12px] font-bold text-ink">{topic.score}%</span>
                    </div>
                    <Progress
                      value={topic.score}
                      height="h-1.5"
                      className="mt-1.5"
                      tone={topic.score < 60 ? "amber" : "teal"}
                    />
                    <p className="mt-1 text-[10.5px] text-muted">
                      {topic.correct} of {topic.attempted} answers correct
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader title="Milestones" icon="award" />
          {summary?.milestones.length ? (
            <ul className="mt-3 space-y-2.5">
              {summary.milestones.map((item) => (
                <li key={item.title} className="flex items-start gap-2.5">
                  <span
                    className={
                      item.achieved
                        ? "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal text-white"
                        : "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-muted"
                    }
                  >
                    {item.achieved ? (
                      <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
                    ) : (
                      <Icon name="target" className="h-3 w-3" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-ink">{item.title}</p>
                    <p className="text-[10.5px] text-slate-ink">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[11.5px] text-slate-ink">Milestones appear as you practise.</p>
          )}
        </Panel>
      </section>

      <section className="mt-6">
        <SectionHeading
          title="Recent tests"
          description="Your latest submitted attempts, newest first"
          action={<ActionLink href="/daily-test">Take today&apos;s test</ActionLink>}
        />
        <Panel padded={false} className="overflow-hidden">
          {history.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon="clipboard"
                title="No tests yet"
                description="Your first submitted daily test will appear here."
              />
            </div>
          ) : (
            <Table
              caption="Recent daily test results"
              head={["Date", "Focus topic", "Score", "Questions", "Time"]}
              rows={history.map((test) => [
                <span key="date" className="text-[12.5px] font-semibold text-ink">
                  {test.label}
                </span>,
                <span key="topic" className="text-[12.5px] text-ink">
                  {test.focusTopic ?? "Mixed"}
                </span>,
                <Badge
                  key="score"
                  tone={
                    test.percentage === null
                      ? "grey"
                      : test.percentage >= 85
                        ? "green"
                        : test.percentage < 70
                          ? "amber"
                          : "blue"
                  }
                >
                  {test.percentage !== null ? `${test.percentage}%` : "—"}
                </Badge>,
                <span key="questions" className="tabular text-[12px] text-slate-ink">
                  {test.score ?? 0}/{test.total}
                </span>,
                <span key="time" className="text-[12px] text-slate-ink">
                  {test.durationMinutes !== null ? `${test.durationMinutes} min` : "—"}
                </span>,
              ])}
            />
          )}
        </Panel>
      </section>

      <section className="mt-6">
        <SectionHeading title="What to do next" description="Based on your weakest topics" />
        <div className="grid gap-3 sm:grid-cols-3">
          <LinkCard
            icon="clipboard"
            title="Practise a weak topic"
            body={
              mastery[0]
                ? `${mastery[0].topic} is at ${mastery[0].score}%. Another set helps.`
                : "Take a daily test to find your weak topics."
            }
            href="/daily-test"
            cta="Start a set"
          />
          <LinkCard
            icon="bookOpen"
            title="Watch a lesson"
            body="Your college's lessons cover the topics that appear in tests."
            href="/learn"
            cta="Open lessons"
          />
          <LinkCard
            icon="briefcase"
            title="Find a matching role"
            body="Your streak and scores feed directly into job match ranking."
            href="/jobs"
            cta="Review roles"
          />
        </div>
      </section>
    </>
  );
}

function LinkCard({
  icon,
  title,
  body,
  href,
  cta,
}: {
  icon: "clipboard" | "bookOpen" | "briefcase";
  title: string;
  body: string;
  href: string;
  cta: string;
}) {
  return (
    <a href={href} className="app-card-interactive block p-4">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <p className="mt-2.5 text-[13px] font-semibold text-ink">{title}</p>
      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">{body}</p>
      <span className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
        {cta} <Icon name="arrowRight" className="h-3 w-3" />
      </span>
    </a>
  );
}
