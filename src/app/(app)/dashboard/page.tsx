import type { Metadata } from "next";
import Link from "next/link";

import { MetaItem, PageHeader, SectionHeading } from "@/components/app/app-shell";
import { ScoreTrendChart } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { ActionLink, Badge, EmptyState, Panel, PanelHeader, StatCard, StatusPill } from "@/components/app/ui";
import { getProgressSummary } from "@/lib/student/progress";
import { listJobs } from "@/lib/student/jobs";
import { listApplications } from "@/lib/student/jobs";
import { listNotifications } from "@/lib/student/notifications";
import { borrowedBooks } from "@/lib/student/library";
import { getResume } from "@/lib/student/resume";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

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

async function safe<T>(work: Promise<T>, fallback: T): Promise<T> {
  try {
    return await work;
  } catch {
    return fallback;
  }
}

export default async function DashboardPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";
  const canReadData = viewer.context.user.id !== "preview" && Boolean(collegeId);

  const [progress, jobs, applications, notifications, loans, resume] = canReadData
    ? await Promise.all([
        safe(getProgressSummary(userId), null),
        safe(listJobs(userId, collegeId, {}), []),
        safe(listApplications(userId), null),
        safe(listNotifications(userId, 4), null),
        safe(borrowedBooks(userId), []),
        safe(getResume(userId), null),
      ])
    : [null, [], null, null, [], null];

  const matchedJobs = jobs.filter((job) => job.match.eligible);
  const topJobs = matchedJobs.slice(0, 3);
  const dueSoon = loans.filter((loan) => loan.daysLeft <= 7);
  const weakTopics = (progress?.topicMastery ?? []).slice(0, 3);
  const trend = (progress?.scoreTrend ?? [])
    .filter((point) => point.score !== null)
    .map((point) => ({ label: point.label, value: point.score as number }));
  const recentApplications = (applications?.rows ?? []).slice(0, 3);

  return (
    <>
      <PageHeader
        eyebrow={today()}
        title={`${greeting()}, ${viewer.firstName}`}
        description={
          matchedJobs.length > 0
            ? `${matchedJobs.length} open role${matchedJobs.length === 1 ? "" : "s"} match your profile right now.`
            : "Keep practising — new roles arrive every week from your placement cell."
        }
        initials={viewer.initials}
        actions={
          <ActionLink href="/daily-test" icon="play" tone="primary">
            {progress?.testsTaken ? "Continue practising" : "Take today's test"}
          </ActionLink>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Learning streak"
          value={`${progress?.streakDays ?? 0} day${progress?.streakDays === 1 ? "" : "s"}`}
          icon="flame"
          tone="amber"
          hint={progress?.streakDays ? "keep it going" : "submit a test to start"}
        />
        <StatCard
          label="Average score"
          value={progress?.averageScore !== null && progress?.averageScore !== undefined ? `${progress.averageScore}%` : "—"}
          icon="target"
          tone="teal"
          hint={progress?.average30Days != null ? `${progress.average30Days}% in the last 30 days` : "no tests yet"}
        />
        <StatCard
          label="Jobs matched to you"
          value={`${matchedJobs.length}`}
          icon="briefcase"
          tone="blue"
          hint={jobs.length > 0 ? `of ${jobs.length} open roles` : "no open roles yet"}
        />
        <StatCard
          label="Books due soon"
          value={`${dueSoon.length}`}
          icon="library"
          tone="ink"
          hint={loans.some((loan) => loan.overdue) ? "one is overdue" : "next 7 days"}
        />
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
              {trend.length > 1 ? (
                <ScoreTrendChart data={trend} />
              ) : (
                <EmptyState
                  icon="chart"
                  title="No scores yet"
                  description="Finish a daily test to start your score trend."
                  action={<ActionLink href="/daily-test" tone="primary">Take a test</ActionLink>}
                />
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
              <MetaItem icon="clipboard">{progress?.testsTaken ?? 0} tests taken</MetaItem>
              <MetaItem icon="award">Best score: {progress?.bestScore != null ? `${progress.bestScore}%` : "—"}</MetaItem>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Recommended roles"
              description="Ranked by your domain, skills, scores and practice"
              icon="briefcase"
              action={<ActionLink href="/jobs">All jobs</ActionLink>}
            />
            {topJobs.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon="briefcase"
                  title="No matching roles yet"
                  description="Your placement cell has not posted a role that fits your profile."
                />
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {topJobs.map((job) => (
                  <li key={job.id}>
                    <Link
                      href={`/jobs/${job.id}`}
                      className="flex items-center gap-3 rounded-xl border border-line-soft px-3 py-2.5 transition hover:bg-mist/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-[13px] font-bold text-teal-deep">
                        {job.employer.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{job.title}</p>
                        <p className="mt-0.5 truncate text-[11.5px] text-slate-ink">{job.meta}</p>
                      </div>
                      <Badge tone="teal">{job.match.score}%</Badge>
                      <Icon name="chevronRight" className="h-4 w-4 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Today's test" icon="clipboard" />
            <p className="mt-3 text-[12.5px] leading-relaxed text-slate-ink">
              {progress?.testsTaken
                ? "A fresh set is ready. Questions are fixed for today once you open them."
                : "Your first set is ready. Ten questions from your domain."}
            </p>
            <Link
              href="/daily-test"
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal text-[13px] font-semibold text-white transition hover:bg-teal-deep"
            >
              <Icon name="play" className="h-3.5 w-3.5" />
              Open today&apos;s test
            </Link>
          </Panel>

          <Panel>
            <PanelHeader title="Weak topics" icon="target" />
            {weakTopics.length === 0 ? (
              <p className="mt-3 text-[11.5px] text-slate-ink">Topic mastery appears after your first test.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {weakTopics.map((topic) => (
                  <li key={topic.topic} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] text-ink">{topic.topic}</span>
                    <Badge tone={topic.score < 70 ? "amber" : "green"}>{topic.score}%</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Reminders" icon="bell" />
            {dueSoon.length === 0 ? (
              <p className="mt-3 text-[11.5px] text-slate-ink">No books are due in the next 7 days.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {dueSoon.map((loan) => (
                  <li key={loan.issueId} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-tint text-[#b45309]">
                      <Icon name="library" className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-ink">{loan.title}</p>
                      <p className="text-[11px] text-slate-ink">
                        {loan.overdue ? `Overdue since ${loan.dueLabel}` : `Due ${loan.dueLabel}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Recent activity" icon="sparkles" />
            {recentApplications.length === 0 ? (
              <p className="mt-3 text-[11.5px] text-slate-ink">You have not applied to a role yet.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {recentApplications.map((row) => (
                  <li key={row.id} className="border-l-2 border-line pl-3">
                    <p className="text-[12px] font-medium text-ink">{row.job.title}</p>
                    <p className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-ink">
                      {row.job.employer}
                      <StatusPill status={row.status} />
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading
          title="Ready when you are"
          description="The two things that move your placement score the most."
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href="/jobs" className="app-card-interactive flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
              <Icon name="briefcase" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink">
                {matchedJobs.length} role{matchedJobs.length === 1 ? "" : "s"} match your profile
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-ink">
                {topJobs[0] ? `Top match ${topJobs[0].match.score}% · ${topJobs[0].employer}` : "Check back soon"}
              </p>
            </div>
            <Icon name="chevronRight" className="h-4 w-4 text-muted" />
          </Link>
          <Link href="/resume" className="app-card-interactive flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
              <Icon name="resume" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-ink">
                Your resume is {resume?.completeness.percent ?? 0}% ready
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-ink">
                {(resume?.completeness.total ?? 5) - (resume?.completeness.filled ?? 0)} sections still empty
              </p>
            </div>
            <Icon name="chevronRight" className="h-4 w-4 text-muted" />
          </Link>
        </div>
      </section>

      {notifications && notifications.rows.length > 0 ? (
        <section className="mt-6">
          <SectionHeading
            title="Notifications"
            description={`${notifications.unread} unread`}
            action={<ActionLink href="/notifications">View all</ActionLink>}
          />
          <Panel>
            <ul className="divide-y divide-line-soft">
              {notifications.rows.map((row) => (
                <li key={row.id} className="flex items-start gap-2 py-2.5 first:pt-0 last:pb-0">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" />
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
                    {row.body ? <p className="mt-0.5 text-[11.5px] text-slate-ink">{row.body}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      ) : null}
    </>
  );
}
