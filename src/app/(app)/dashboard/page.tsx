import type { Metadata } from "next";
import Link from "next/link";

import { MetaItem, PageHeader, SectionHeading } from "@/components/app/app-shell";
import { ScoreTrendChart } from "@/components/app/charts";
import { Icon, type IconName } from "@/components/app/icons";
import { ActionLink, Badge, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import { dashboardActivity, dashboardReminders, todayPlan } from "@/lib/app-data";
import { scoreTrend, studentStats } from "@/lib/deck-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const statIcons: Record<string, IconName> = {
  "Learning streak": "flame",
  "Average score": "target",
  "Jobs matched to you": "briefcase",
  "Books due soon": "library",
};

const statTones: Record<string, "teal" | "amber" | "blue" | "ink"> = {
  "Learning streak": "amber",
  "Average score": "teal",
  "Jobs matched to you": "blue",
  "Books due soon": "ink",
};

const planTones = {
  teal: "bg-teal",
  amber: "bg-amber",
  blue: "bg-[#3b82f6]",
} as const;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function today(): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export default async function DashboardPage() {
  const viewer = await requireStudent();

  return (
    <>
      <PageHeader
        eyebrow={today()}
        title={`${greeting()}, ${viewer.firstName}`}
        description="Your practice is trending up. Finish today's test before the Acme Tech deadline closes."
        initials={viewer.initials}
        actions={<ActionLink href="/daily-test" icon="play" tone="primary">Continue test</ActionLink>}
      />

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {studentStats.map((stat) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={statIcons[stat.label] ?? "dot"}
            tone={statTones[stat.label] ?? "teal"}
            hint={
              stat.label === "Average score"
                ? "up 6% this week"
                : stat.label === "Learning streak"
                  ? "personal best"
                  : stat.label === "Books due soon"
                    ? "one is overdue"
                    : "two close this week"
            }
          />
        ))}
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Score trend"
              description="Daily test averages over the last 7 days"
              icon="chart"
              action={<ActionLink href="/progress">Full progress</ActionLink>}
            />
            <div className="mt-4 h-[236px]">
              <ScoreTrendChart data={scoreTrend} />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
              <MetaItem icon="trending">Best day: Sunday · 86%</MetaItem>
              <MetaItem icon="target">Weekly goal: 85%</MetaItem>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Today's plan"
              description="Three small steps, about 35 minutes"
              icon="clipboard"
            />
            <ul className="mt-4 space-y-2">
              {todayPlan.map((item) => (
                <li
                  key={item.title}
                  className="flex items-center gap-3 rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5"
                >
                  <span
                    aria-hidden="true"
                    className={`h-9 w-1 shrink-0 rounded-full ${planTones[item.tone]}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-slate-ink">{item.meta}</p>
                  </div>
                  <Badge tone={item.status === "In progress" ? "teal" : item.status === "Next" ? "amber" : "blue"}>
                    {item.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="relative overflow-hidden">
            <div aria-hidden="true" className="absolute -top-10 -right-10 h-28 w-28 rounded-full bg-teal-tint" />
            <div className="relative">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
                In progress
              </p>
              <h2 className="mt-1.5 text-[16px] font-bold text-ink">SQL joins</h2>
              <p className="mt-0.5 text-[12px] text-slate-ink">Information Technology · daily test</p>

              <div className="mt-4 flex items-end justify-between">
                <p className="tabular text-[30px] leading-none font-bold text-ink">
                  6<span className="text-[16px] font-semibold text-muted"> / 10</span>
                </p>
                <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-ink">
                  <Icon name="clock" className="h-3.5 w-3.5" /> 5:12 left
                </span>
              </div>
              <Progress value={60} className="mt-2.5" />

              <div className="mt-4 flex items-center gap-2">
                <span className="text-[11px] text-slate-ink">Weak topic</span>
                <Badge tone="amber">SQL joins</Badge>
              </div>

              <Link
                href="/daily-test"
                className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal text-[13px] font-semibold text-white transition hover:bg-teal-deep"
              >
                <Icon name="play" className="h-3.5 w-3.5" />
                Continue test
              </Link>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Reminders" icon="bell" />
            <ul className="mt-3 space-y-2.5">
              {dashboardReminders.map((reminder) => (
                <li key={reminder.title} className="flex items-start gap-2.5">
                  <span
                    className={
                      reminder.tone === "blue"
                        ? "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#dbeafe] text-[#1d4ed8]"
                        : "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-tint text-[#b45309]"
                    }
                  >
                    <Icon
                      name={reminder.tone === "blue" ? "calendar" : "library"}
                      className="h-3.5 w-3.5"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink">{reminder.title}</p>
                    <p className="mt-0.5 text-[11.5px] text-slate-ink">{reminder.meta}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Recent activity" icon="sparkles" />
            <ol className="mt-3 space-y-3">
              {dashboardActivity.map((item) => (
                <li key={item.title} className="border-l-2 border-line pl-3">
                  <p className="text-[12.5px] font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-ink">{item.meta}</p>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading
          title="Ready when you are"
          description="Two things that move your placement score the most this week."
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/jobs"
            className="app-card-interactive flex items-center gap-3 p-4"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
              <Icon name="briefcase" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink">5 jobs match your profile</p>
              <p className="mt-0.5 text-[11.5px] text-slate-ink">Top match 92% · closes in 3 days</p>
            </div>
            <Icon name="chevronRight" className="h-4 w-4 text-muted" />
          </Link>
          <Link href="/resume" className="app-card-interactive flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
              <Icon name="resume" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink">Your resume is 78% ready</p>
              <p className="mt-0.5 text-[11.5px] text-slate-ink">2 suggestions from your mentor</p>
            </div>
            <Icon name="chevronRight" className="h-4 w-4 text-muted" />
          </Link>
        </div>
      </section>
    </>
  );
}
