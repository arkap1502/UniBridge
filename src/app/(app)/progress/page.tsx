import type { Metadata } from "next";
import Link from "next/link";

import { MetaItem, PageHeader, SectionHeading } from "@/components/app/app-shell";
import { MiniBars, ScoreTrendChart } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import {
  ActionLink,
  Badge,
  Panel,
  PanelHeader,
  Progress,
  StatCard,
  Table,
} from "@/components/app/ui";
import {
  practiceGoalMinutes,
  practiceStreak,
  progressMilestones,
  recentTests,
  topicMastery,
  weeklyPractice,
} from "@/lib/app-data";
import { scoreTrend } from "@/lib/deck-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Progress" };
export const dynamic = "force-dynamic";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const WEEK_LABELS = ["Sep", "Oct", "Nov"] as const;
const HEATMAP_DAYS = practiceStreak.length;
const HEATMAP_WEEKS = Math.ceil(HEATMAP_DAYS / DAY_LABELS.length);
const STREAK_LEVELS = [
  "No practice",
  "Short session · 10 min",
  "Practice · 20 min",
  "Deep session · 34 min",
] as const;

function cellTone(level: number): string {
  if (level <= 0) return "bg-line-soft";
  if (level === 1) return "bg-teal/25";
  if (level === 2) return "bg-teal/55";
  return "bg-teal";
}

/** Weekly practice numbers the panels quote, derived once from the data. */
const practice = (() => {
  const minutes = weeklyPractice.reduce((total, day) => total + day.value, 0);
  const bestDay = weeklyPractice.reduce((best, day) => (day.value > best.value ? day : best));
  const goalPct = Math.round((minutes / practiceGoalMinutes) * 100);

  return {
    minutes,
    perDay: Math.round(minutes / weeklyPractice.length),
    bestDay,
    goalPct,
    daysPractised: practiceStreak.filter((level) => level > 0).length,
  };
})();

/** Topic bands, counted so the heading can state the split. */
const mastery = (() => {
  const strong = topicMastery.filter((topic) => topic.band === "Strong").length;
  const improving = topicMastery.filter((topic) => topic.band === "Improving").length;
  const weak = topicMastery.filter((topic) => topic.band === "Weak").length;
  const average = Math.round(
    topicMastery.reduce((total, topic) => total + topic.score, 0) / topicMastery.length,
  );

  return { strong, improving, weak, average };
})();

const nextMilestone = progressMilestones.find((item) => !item.done);

function StreakHeatmap() {
  return (
    <div className="mt-4">
      <div className="flex gap-1.5">
        <div
          className="grid shrink-0 gap-[3px] pr-1 text-[9px] leading-none text-muted"
          style={{ gridTemplateRows: `repeat(${DAY_LABELS.length}, 13px)` }}
          aria-hidden="true"
        >
          {DAY_LABELS.map((day) => (
            <span key={day} className="flex h-[13px] items-center justify-end">
              {day === "Mon" || day === "Wed" || day === "Fri" || day === "Sun" ? day[0] : ""}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className="grid gap-[3px]"
            style={{
              gridTemplateColumns: `repeat(${HEATMAP_WEEKS}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${DAY_LABELS.length}, 13px)`,
              gridAutoFlow: "column",
            }}
            role="img"
            aria-label={`Practice streak heatmap, last ${HEATMAP_WEEKS} weeks`}
          >
            {practiceStreak.map((level, index) => (
              <span
                key={index}
                title={`Week ${Math.floor(index / DAY_LABELS.length) + 1} · ${DAY_LABELS[index % DAY_LABELS.length]} · ${STREAK_LEVELS[level]}`}
                className={`h-[13px] w-full rounded-[3px] ${cellTone(level)}`}
              />
            ))}
          </div>

          <div className="mt-1.5 grid grid-cols-3 text-[9.5px] text-muted">
            {WEEK_LABELS.map((month) => (
              <span key={month}>{month}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-1 text-[9.5px] text-muted">
        <span>Less</span>
        {[0, 1, 2, 3].map((level) => (
          <span key={level} className={`h-2.5 w-2.5 rounded-[3px] ${cellTone(level)}`} />
        ))}
        <span>More</span>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line-soft pt-3">
        {[
          { label: "Current", value: "12 days" },
          { label: "Best", value: "27 days" },
          { label: "Practised", value: `${practice.daysPractised}/${HEATMAP_DAYS} days` },
        ].map((row) => (
          <div key={row.label}>
            <dt className="text-[10px] tracking-[0.06em] text-muted uppercase">{row.label}</dt>
            <dd className="tabular mt-0.5 text-[12.5px] font-bold text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default async function ProgressPage() {
  const viewer = await requireStudent();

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
          value="12 days"
          icon="flame"
          tone="amber"
          trend={{ direction: "up", label: "personal best 27" }}
        />
        <StatCard
          label="Average score"
          value="82%"
          icon="target"
          trend={{ direction: "up", label: "+6% vs last week" }}
        />
        <StatCard
          label="Best score"
          value="94%"
          icon="award"
          tone="blue"
          hint="Operating systems · 3 weeks ago"
        />
        <StatCard
          label="Practice this week"
          value={`${practice.minutes} min`}
          icon="clock"
          tone="ink"
          hint={`${practice.perDay} min a day`}
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader
            title="Average score"
            description="Daily test average, last seven days"
            icon="chart"
            action={<Badge tone="green">+18% in a month</Badge>}
          />
          <div className="mt-4 h-[240px]">
            <ScoreTrendChart data={scoreTrend} label="Average score by day" />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
            <MetaItem icon="trending">Best day: Sunday · 86%</MetaItem>
            <MetaItem icon="target">Weekly goal: 85%</MetaItem>
          </div>
        </Panel>

        <Panel className="flex flex-col">
          <PanelHeader
            title="Practice this week"
            description="Minutes per day"
            icon="clock"
            action={
              <Badge tone={practice.goalPct >= 100 ? "green" : "grey"}>{practice.goalPct}% of goal</Badge>
            }
          />
          <div className="mt-4">
            <MiniBars data={weeklyPractice} max={40} />
          </div>

          <div className="mt-3 space-y-2 border-t border-line-soft pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] text-slate-ink">Weekly total</span>
              <span className="tabular text-[13px] font-bold text-ink">
                {practice.minutes} / {practiceGoalMinutes} min
              </span>
            </div>
            <Progress
              value={practice.goalPct}
              height="h-1.5"
              tone={practice.goalPct >= 100 ? "positive" : "teal"}
            />
            <p className="text-[11px] leading-relaxed text-slate-ink">
              {practice.bestDay.label} was your longest session at {practice.bestDay.value} minutes.
              {" "}
              {Math.max(practiceGoalMinutes - practice.minutes, 0)} minutes left to hit this week&apos;s
              goal.
            </p>
          </div>
        </Panel>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Panel>
          <PanelHeader
            title="Topic mastery"
            description={`${mastery.strong} strong · ${mastery.improving} improving · ${mastery.weak} weak`}
            icon="target"
            action={<ActionLink href="/learn">Revise weak topics</ActionLink>}
          />
          <ul className="mt-4 space-y-3">
            {topicMastery.map((topic) => (
              <li key={topic.topic}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] font-semibold text-ink">{topic.topic}</span>
                    <Badge
                      tone={
                        topic.band === "Weak" ? "amber" : topic.band === "Strong" ? "green" : "blue"
                      }
                    >
                      {topic.band}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        topic.delta >= 0
                          ? "text-[10.5px] font-semibold text-positive"
                          : "text-[10.5px] font-semibold text-danger"
                      }
                    >
                      {topic.delta >= 0 ? "+" : ""}
                      {topic.delta}
                    </span>
                    <span className="tabular text-[12px] font-bold text-ink">{topic.score}%</span>
                  </div>
                </div>
                <Progress
                  value={topic.score}
                  height="h-1.5"
                  className="mt-1.5"
                  tone={topic.band === "Weak" ? "amber" : "teal"}
                />
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
            <MetaItem icon="chart">Average mastery: {mastery.average}%</MetaItem>
            <MetaItem icon="target">Placement threshold: 70%</MetaItem>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Practice streak"
              description={`Last ${HEATMAP_WEEKS} weeks`}
              icon="flame"
              action={<Badge tone="amber">12 days</Badge>}
            />
            <StreakHeatmap />
          </Panel>

          <Panel>
            <PanelHeader title="Milestones" icon="award" />
            <ul className="mt-3 space-y-2.5">
              {progressMilestones.map((item) => (
                <li key={item.title} className="flex items-start gap-2.5">
                  <span
                    className={
                      item.done
                        ? "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal text-white"
                        : "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-muted"
                    }
                  >
                    {item.done ? (
                      <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
                    ) : (
                      <Icon name="target" className="h-3 w-3" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-ink">{item.title}</p>
                    <p className="text-[10.5px] text-slate-ink">{item.meta}</p>
                  </div>
                </li>
              ))}
            </ul>

            {nextMilestone ? (
              <div className="mt-3 border-t border-line-soft pt-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-ink">Next up: {nextMilestone.title}</span>
                  <span className="tabular text-slate-ink">{nextMilestone.progress}%</span>
                </div>
                <Progress value={nextMilestone.progress} height="h-1.5" className="mt-1.5" />
              </div>
            ) : null}
          </Panel>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading
          title="Recent tests"
          description="Every daily test from the last week, newest first"
          action={<ActionLink href="/daily-test">{"Take today's test"}</ActionLink>}
        />
        <Panel padded={false} className="overflow-hidden">
          <Table
            caption="Recent daily test results"
            head={["Date", "Topic", "Score", "Change", "Questions"]}
            rows={recentTests.map((test) => [
              <span key="date" className="text-[12.5px] font-semibold text-ink">
                {test.date}
              </span>,
              <span key="topic" className="text-[12.5px] text-ink">
                {test.topic}
              </span>,
              <Badge
                key="score"
                tone={test.score >= 85 ? "green" : test.score < 70 ? "amber" : "blue"}
              >
                {test.score}%
              </Badge>,
              <span
                key="change"
                className={
                  test.change >= 0
                    ? "text-[12px] font-semibold text-positive"
                    : "text-[12px] font-semibold text-danger"
                }
              >
                {test.change >= 0 ? "+" : ""}
                {test.change} pts
              </span>,
              <span key="questions" className="tabular text-[12px] text-slate-ink">
                {test.questions}
              </span>,
            ])}
          />
        </Panel>
      </section>

      <section className="mt-6">
        <SectionHeading title="What to do next" description="Based on your last ten tests" />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: "clipboard" as const,
              title: "Two SQL sets",
              body: "Joins is the only topic below 70%. Two 10-minute sets should clear it.",
              href: "/daily-test",
              cta: "Start a set",
            },
            {
              icon: "bookOpen" as const,
              title: "Watch lesson 4",
              body: "Left, right and full joins — 9 minutes of video you have not opened yet.",
              href: "/learn",
              cta: "Open lesson",
            },
            {
              icon: "briefcase" as const,
              title: "Apply by Friday",
              body: "Acme Tech closes in 3 days and you are a 92% match.",
              href: "/jobs",
              cta: "Review the role",
            },
          ].map((card) => (
            <Link key={card.title} href={card.href} className="app-card-interactive block p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
                <Icon name={card.icon} className="h-4 w-4" />
              </span>
              <p className="mt-2.5 text-[13px] font-semibold text-ink">{card.title}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">{card.body}</p>
              <span className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
                {card.cta} <Icon name="arrowRight" className="h-3 w-3" />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
