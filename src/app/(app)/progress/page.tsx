import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { MiniBars, ScoreTrendChart } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { ActionLink, Badge, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import { practiceStreak, progressMilestones, topicMastery, weeklyPractice } from "@/lib/app-data";
import { scoreTrend, studentStats } from "@/lib/deck-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Progress" };
export const dynamic = "force-dynamic";

const intensity = [
  "bg-line-soft",
  "bg-teal/25",
  "bg-teal/55",
  "bg-teal",
];

function cellClass(level: number): string {
  if (level <= 0) return "bg-line-soft";
  if (level === 1) return "bg-teal/25";
  if (level === 2) return "bg-teal/55";
  return "bg-teal";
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
        actions={<ActionLink href="/daily-test" icon="play" tone="primary">Practise now</ActionLink>}
      />

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {studentStats.map((stat, index) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={index === 0 ? "flame" : index === 1 ? "target" : index === 2 ? "briefcase" : "library"}
            tone={index === 0 ? "amber" : "teal"}
            trend={
              index === 1
                ? { direction: "up", label: "+6% vs last week" }
                : index === 0
                  ? { direction: "up", label: "personal best" }
                  : undefined
            }
          />
        ))}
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
        </Panel>

        <Panel>
          <PanelHeader title="Practice this week" description="Minutes per day" icon="clock" />
          <div className="mt-4">
            <MiniBars data={weeklyPractice} />
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line-soft pt-3">
            <span className="text-[11.5px] text-slate-ink">Weekly total</span>
            <span className="tabular text-[13px] font-bold text-ink">155 min</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-ink">
            Saturday was your longest session at 34 minutes.
          </p>
        </Panel>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Panel>
          <PanelHeader
            title="Topic mastery"
            description="Mastery is recalculated after every test"
            icon="target"
            action={<ActionLink href="/learn">Revise weak topics</ActionLink>}
          />
          <ul className="mt-4 space-y-3">
            {topicMastery.map((topic) => (
              <li key={topic.topic}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[12.5px] font-semibold text-ink">{topic.topic}</span>
                    <Badge tone={topic.band === "Weak" ? "amber" : topic.band === "Strong" ? "green" : "blue"}>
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
                  tone={topic.score < 70 ? "amber" : "teal"}
                />
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Practice streak"
              description="Last 12 weeks"
              icon="flame"
              action={<Badge tone="amber">12 days</Badge>}
            />
            <div className="mt-4 flex gap-1.5">
              <div className="flex flex-col justify-between py-[1px] text-[9px] text-muted">
                <span>M</span>
                <span>W</span>
                <span>F</span>
                <span>S</span>
              </div>
              <div
                className="grid flex-1 grid-flow-col grid-rows-7 gap-[3px]"
                role="img"
                aria-label="Practice streak heatmap, 12 weeks"
              >
                {practiceStreak.map((level, index) => (
                  <span
                    key={index}
                    className={`aspect-square rounded-[3px] ${cellClass(level)}`}
                  />
                ))}
              </div>
            </div>
            <div className="mt-3 flex items-center justify-end gap-1 text-[9.5px] text-muted">
              <span>Less</span>
              {intensity.map((tone, index) => (
                <span key={index} className={`h-2.5 w-2.5 rounded-[3px] ${tone}`} />
              ))}
              <span>More</span>
            </div>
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
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-ink">{item.title}</p>
                    <p className="text-[10.5px] text-slate-ink">{item.meta}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading
          title="What to do next"
          description="Based on your last ten tests"
        />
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
