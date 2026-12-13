import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs, Metric } from "@/components/app/career-tabs";
import { Icon } from "@/components/app/icons";
import { JobCard } from "@/components/app/job-card";
import { Badge, EmptyState, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { buildCapabilityProfile } from "@/lib/career/capability";
import { getCareerProfile } from "@/lib/career/profile";
import { getRecommendations } from "@/lib/career/recommendations";
import { getActiveRoadmap } from "@/lib/career/roadmap";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Career dashboard" };
export const dynamic = "force-dynamic";

export default async function CareerDashboardPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader
          eyebrow="Career"
          title="Career intelligence"
          description="Recommendations, readiness and a personal roadmap from your real UniBridge data."
          initials={viewer.initials}
        />
        <CareerTabs active="/career" />
        <Panel className="mt-5">
          <p className="text-[13px] font-semibold text-ink">Sign in to see your career plan</p>
          <p className="mt-1 text-[12px] leading-relaxed text-slate-ink">
            The career screens use your resume, daily tests and progress, so they need a signed-in
            student account.
          </p>
        </Panel>
      </>
    );
  }

  const profile = await buildCapabilityProfile(userId, collegeId);
  const [recommendations, roadmap, careerProfile] = await Promise.all([
    getRecommendations(userId, collegeId),
    getActiveRoadmap(profile),
    getCareerProfile(userId),
  ]);

  const target = recommendations.target;
  const targetReadiness = target?.readiness ?? null;
  const topCard = recommendations.almost[0]?.job ?? recommendations.best[0]?.job ?? null;
  const nextMilestone = roadmap?.milestones.find((row) => row.status !== "COMPLETED") ?? null;

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title={careerProfile.goal ? careerProfile.goal : "Your career dashboard"}
        description="Built from your resume, projects, daily tests and learning progress. Every score shows the evidence behind it."
        initials={viewer.initials}
        actions={
          <Link
            href="/career/roles"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            <Icon name="target" className="h-3.5 w-3.5" /> Choose a target role
          </Link>
        }
      />
      <CareerTabs active="/career" />

      <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric
          label="Target role"
          value={target ? target.name : "Not set"}
          hint={target ? target.domain : "Pick one to unlock readiness"}
        />
        <Metric
          label="Readiness"
          value={targetReadiness !== null ? `${targetReadiness}%` : "—"}
          hint="For your target role, not a hiring chance"
        />
        <Metric
          label="Roadmap"
          value={roadmap ? `${roadmap.progress.percent}%` : "—"}
          hint={
            roadmap
              ? `${roadmap.progress.completed} of ${roadmap.progress.total} milestones`
              : "No roadmap yet"
          }
        />
        <Metric
          label="Open roles"
          value={String(recommendations.counts.openJobs)}
          hint="Posted by your college"
        />
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Best match for you"
              description="Roles you can apply for now, using the UniBridge match formula"
              icon="sparkles"
              action={<Link href="/jobs" className="text-[11.5px] font-semibold text-teal-deep">All jobs</Link>}
            />
            <div className="mt-3 space-y-3">
              {recommendations.best.length === 0 ? (
                <EmptyState
                  icon="briefcase"
                  title="No role clears every rule yet"
                  description="You can still see close matches below, or apply filters on the jobs page."
                  action={<Link href="/jobs" className="text-[12px] font-semibold text-teal-deep underline">Browse jobs</Link>}
                />
              ) : (
                recommendations.best.map((row) => <JobCard key={row.job.id} job={row.job} />)
              )}
            </div>
          </Panel>

          {recommendations.almost.length > 0 ? (
            <Panel>
              <PanelHeader
                title="Jobs you are almost qualified for"
                description="A few skills short. Each row shows exactly what is missing."
                icon="target"
              />
              <ul className="mt-3 space-y-2.5">
                {recommendations.almost.map((row) => (
                  <li key={row.job.id} className="rounded-xl border border-line-soft px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/jobs/${row.job.id}`} className="text-[12.5px] font-semibold text-ink hover:text-teal-deep">
                          {row.job.title}
                        </Link>
                        <p className="text-[11px] text-slate-ink">
                          {row.job.employer}
                          {row.job.location ? ` · ${row.job.location}` : ""}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">{row.reason}</p>
                      </div>
                      <div className="text-right">
                        <p className="tabular text-[15px] font-bold text-teal-deep">{row.job.match.score}%</p>
                        <p className="text-[10px] text-muted">match</p>
                      </div>
                    </div>
                    {row.missingSkills.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {row.missingSkills.map((skill) => (
                          <Badge key={skill} tone="amber">{skill}</Badge>
                        ))}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {recommendations.prepare.length > 0 ? (
            <Panel>
              <PanelHeader
                title="Roles to prepare for"
                description="Longer-term targets. Readiness and missing skills come from your evidence."
                icon="layers"
              />
              <ul className="mt-3 space-y-2">
                {recommendations.prepare.map((row) => (
                  <li key={row.job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-soft px-3 py-2">
                    <div className="min-w-0">
                      <Link href={`/jobs/${row.job.id}`} className="text-[12.5px] font-semibold text-ink hover:text-teal-deep">
                        {row.job.title}
                      </Link>
                      <p className="text-[11px] text-slate-ink">{row.job.employer}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="grey">{row.job.match.score}% match</Badge>
                      {row.estimate ? <span className="text-[10.5px] text-muted">{row.estimate}</span> : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel>
            <PanelHeader title="Your progression" description="Illustrative path, not a fixed sequence" icon="trending" />
            <ol className="mt-3 space-y-0">
              {[
                { label: "Evidence today", detail: `${profile.skills.length} skills with evidence` },
                ...(roadmap
                  ? roadmap.progress.byStage.map((stage) => ({
                      label: stage.title,
                      detail: stage.total === 0 ? "Not part of this plan" : `${stage.completed} of ${stage.total} done`,
                    }))
                  : []),
                { label: target?.name ?? "Target role", detail: target ? `Readiness ${target.readiness}%` : "Choose a role" },
              ].map((step, index, list) => (
                <li key={`${step.label}-${index}`} className="relative flex gap-3 pb-3 last:pb-0">
                  <span className="relative flex flex-col items-center">
                    <span className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-teal-tint text-[10px] font-bold text-teal-deep">
                      {index + 1}
                    </span>
                    {index < list.length - 1 ? <span className="mt-1 w-px flex-1 bg-line" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] font-semibold text-ink">{step.label}</span>
                    <span className="block text-[11px] text-slate-ink">{step.detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-4">
          {target ? (
            <Panel>
              <PanelHeader
                title="Readiness breakdown"
                description={`${target.name} · readiness, not a hiring probability`}
                icon="chart"
              />
              <p className="tabular mt-2 text-[26px] font-bold text-teal-deep">{target.readiness}%</p>
              <div className="mt-3 space-y-2">
                {[
                  ["Technical skills", 30, target.coveragePercent],
                  ["Practical projects", 15, Math.min(profile.projects.length, 3) * 33],
                  ["Assessment", 20, Math.round(profile.assessment.average ?? 0)],
                  ["Resume", 15, profile.resume.completeness],
                  ["Certificates", 10, Math.min(profile.certificates.length, 3) * 34],
                  ["Interview prep", 10, roadmap ? roadmap.progress.percent : 0],
                ].map(([label, weight, value]) => (
                  <div key={String(label)}>
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span className="text-slate-ink">{label}</span>
                      <span className="tabular font-semibold text-ink">{String(value)}%</span>
                    </div>
                    <Progress value={Number(value)} height="h-1.5" className="mt-1" />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10.5px] leading-relaxed text-muted">
                Weights: skills 30, projects 15, assessment 20, resume 15, certificates 10,
                interview preparation 10. Full detail on the skills page.
              </p>
              <Link href="/career/skills" className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
                See every gap <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            </Panel>
          ) : (
            <Panel>
              <PanelHeader title="Pick a target role" icon="target" />
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
                Readiness, gaps and the roadmap all need a target. The catalogue is grouped by
                domain.
              </p>
              <Link href="/career/roles" className="mt-3 flex h-9 items-center justify-center rounded-lg bg-teal text-[12px] font-semibold text-white">
                Browse career roles
              </Link>
            </Panel>
          )}

          {roadmap ? (
            <Panel>
              <PanelHeader title="Roadmap progress" description={`Version ${roadmap.version} · ${roadmap.horizonDays}-day plan`} icon="clipboard" />
              <Progress value={roadmap.progress.percent} className="mt-3" />
              <p className="mt-1.5 text-[11px] text-slate-ink">
                {roadmap.progress.completed} of {roadmap.progress.total} milestones complete
              </p>
              {nextMilestone ? (
                <div className="mt-3 rounded-xl bg-mist px-3 py-2">
                  <p className="text-[10px] font-semibold tracking-[0.08em] text-slate-ink uppercase">Next</p>
                  <p className="mt-0.5 text-[12px] font-semibold text-ink">{nextMilestone.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-ink">
                    {nextMilestone.completionCriteria}
                  </p>
                </div>
              ) : null}
              <Link href="/career/roadmap" className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
                Open roadmap <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            </Panel>
          ) : null}

          <Panel>
            <PanelHeader title="Skills to improve" icon="layers" />
            {recommendations.target && recommendations.target.missingSkills.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {recommendations.target.missingSkills.slice(0, 8).map((skill) => (
                  <Badge key={skill} tone="amber">{skill}</Badge>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
                {profile.skills.length === 0
                  ? "Add skills to your resume so UniBridge can measure them."
                  : "No missing skills for your target role."}
              </p>
            )}
            <Link href="/career/skills" className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
              Skill analysis <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.1em] text-teal uppercase">Data used</p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-white/70">
              <li>Resume skills, projects and certificates</li>
              <li>Daily test answers and topics</li>
              <li>Finished lessons and streaks</li>
              <li>Your job preferences and target role</li>
            </ul>
            <p className="mt-2 text-[10.5px] text-white/45">
              No personal trait is used. Change resume visibility in Privacy.
            </p>
          </Panel>

          {topCard ? (
            <Panel>
              <PanelHeader title="One role to look at" icon="briefcase" />
              <Link href={`/jobs/${topCard.id}`} className="mt-2 block text-[12.5px] font-semibold text-ink hover:text-teal-deep">
                {topCard.title}
              </Link>
              <p className="text-[11px] text-slate-ink">
                {topCard.employer} · {topCard.match.score}% match
              </p>
            </Panel>
          ) : null}
        </div>
      </section>
    </>
  );
}
