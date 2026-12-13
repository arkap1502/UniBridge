import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs, Metric } from "@/components/app/career-tabs";
import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { EVIDENCE_STRENGTH_LABEL } from "@/lib/career/evidence";
import { getCareerInsights } from "@/lib/career/intelligence";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Skill analysis" };
export const dynamic = "force-dynamic";

const STRENGTH_TONE = {
  DEMONSTRATED: "green",
  SUPPORTED: "teal",
  DECLARED: "amber",
  WEAK: "amber",
  MISSING: "grey",
} as const;

export default async function CareerSkillsPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader eyebrow="Career" title="Skill analysis" initials={viewer.initials} />
        <CareerTabs active="/career/skills" />
        <Panel className="mt-5">
          <p className="text-[12.5px] text-slate-ink">Sign in to see your skill evidence.</p>
        </Panel>
      </>
    );
  }

  const insights = await getCareerInsights(userId, collegeId);
  const profile = insights.profile;
  const demonstrated = profile.skills.filter((row) => row.strength === "DEMONSTRATED").length;
  const supported = profile.skills.filter((row) => row.strength === "SUPPORTED").length;
  const declaredOnly = profile.skills.filter((row) => row.strength === "DECLARED").length;

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Skills and gaps"
        description={`Evidence is grouped by source for the ${insights.domainGroup} domain. A skill is not assumed from your domain choice.`}
        initials={viewer.initials}
        actions={
          <Link href="/resume" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist">
            <Icon name="resume" className="h-3.5 w-3.5" /> Edit resume
          </Link>
        }
      />
      <CareerTabs active="/career/skills" />

      <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Demonstrated" value={String(demonstrated)} hint="Tests, certificates or projects" />
        <Metric label="Supported" value={String(supported)} hint="Project or finished course" />
        <Metric label="Declared only" value={String(declaredOnly)} hint="On the resume, no proof yet" />
        <Metric label="Gaps" value={String(insights.gaps.length)} hint={`Asked for in ${insights.domainGroup}`} />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Your skill evidence"
              description="Every row says where the evidence comes from"
              icon="layers"
              action={<Badge tone="teal">{profile.skills.length} skills</Badge>}
            />
            {profile.skills.length === 0 ? (
              <div className="mt-3">
                <EmptyState
                  icon="resume"
                  title="No skills recorded yet"
                  description="Add skills to your resume, or finish a lesson. Daily tests also create evidence."
                  action={<Link href="/resume" className="text-[12px] font-semibold text-teal-deep underline">Add skills</Link>}
                />
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-line-soft">
                {profile.skills.map((row) => (
                  <li key={row.skill} className="py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold text-ink">{row.skill}</p>
                      <Badge tone={STRENGTH_TONE[row.strength]}>{EVIDENCE_STRENGTH_LABEL[row.strength]}</Badge>
                    </div>
                    {row.sources.length > 0 ? (
                      <ul className="mt-1 space-y-0.5">
                        {row.sources.map((source) => (
                          <li key={`${source.kind}-${source.label}`} className="text-[10.5px] text-slate-ink">
                            <span className="font-semibold text-muted">{source.kind.toLowerCase()} · </span>
                            {source.label}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Gaps that matter most"
              description="Skills the roles in your domain ask for, ordered by how many roles need them"
              icon="target"
            />
            {insights.gaps.length === 0 ? (
              <p className="mt-2 text-[12px] text-slate-ink">No catalogue gaps in this domain. Good position.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {insights.gaps.slice(0, 10).map((row, index) => (
                  <li key={row.skill} className="rounded-xl border border-line-soft px-3 py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12px] font-semibold text-ink">
                        {index + 1}. {row.skill}
                      </p>
                      <Badge tone="grey">{row.askedByRoles.length} role{row.askedByRoles.length === 1 ? "" : "s"}</Badge>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-slate-ink">
                      {row.askedByRoles.slice(0, 4).join(" · ")}
                    </p>
                    {row.topicsToPractise.length > 0 ? (
                      <p className="mt-1 text-[10.5px] text-[#92400e]">
                        Weak topics: {row.topicsToPractise.join(", ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Daily test topics" description="Last 60 days" icon="chart" />
            {profile.assessment.topicMastery.length === 0 ? (
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
                No submitted tests yet. Take the daily test to create assessment evidence.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {profile.assessment.topicMastery.map((topic) => (
                  <li key={topic.topic}>
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <span className="min-w-0 truncate text-slate-ink">{topic.topic}</span>
                      <span className="tabular shrink-0 font-semibold text-ink">{topic.score}%</span>
                    </div>
                    <Progress
                      value={topic.score}
                      height="h-1.5"
                      className="mt-1"
                      tone={topic.score < 50 ? "amber" : topic.score >= 80 ? "positive" : "teal"}
                    />
                  </li>
                ))}
              </ul>
            )}
            <Link href="/daily-test" className="mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
              Take today&apos;s test <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>

          <Panel>
            <PanelHeader title="Profile evidence" icon="idCard" />
            <ul className="mt-2 space-y-1.5 text-[11.5px] text-slate-ink">
              <li className="flex justify-between gap-2"><span>Resume completeness</span><span className="font-semibold text-ink">{profile.resume.completeness}%</span></li>
              <li className="flex justify-between gap-2"><span>Projects</span><span className="font-semibold text-ink">{profile.projects.length}</span></li>
              <li className="flex justify-between gap-2"><span>Certificates</span><span className="font-semibold text-ink">{profile.certificates.length}</span></li>
              <li className="flex justify-between gap-2"><span>Work experience</span><span className="font-semibold text-ink">{profile.experienceCount}</span></li>
              <li className="flex justify-between gap-2"><span>Lessons finished</span><span className="font-semibold text-ink">{profile.courseCompletion}%</span></li>
              <li className="flex justify-between gap-2"><span>Streak</span><span className="font-semibold text-ink">{profile.streakDays} days</span></li>
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Most requested here" icon="briefcase" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {insights.mostRequested.map((row) => (
                <Badge key={row.skill} tone={row.hasEvidence ? "teal" : "grey"}>
                  {row.skill} · {row.roles}
                </Badge>
              ))}
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              The number is how many catalogue roles in this domain list the skill. Teal means you
              already have some evidence.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
