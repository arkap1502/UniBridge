import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs, Metric } from "@/components/app/career-tabs";
import { GenerateRoadmapButton } from "@/components/app/career-actions";
import { Icon } from "@/components/app/icons";
import { RoadmapBoard } from "@/components/app/roadmap-board";
import { Badge, EmptyState, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { buildCapabilityProfile } from "@/lib/career/capability";
import { getCareerProfile } from "@/lib/career/profile";
import { getActiveRoadmap } from "@/lib/career/roadmap";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Career roadmap" };
export const dynamic = "force-dynamic";

export default async function RoadmapPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader eyebrow="Career" title="Career roadmap" initials={viewer.initials} />
        <CareerTabs active="/career/roadmap" />
        <Panel className="mt-5">
          <p className="text-[12.5px] text-slate-ink">Sign in to build a roadmap from your profile.</p>
        </Panel>
      </>
    );
  }

  const profile = await buildCapabilityProfile(userId, collegeId);
  const [roadmap, careerProfile] = await Promise.all([
    getActiveRoadmap(profile),
    getCareerProfile(userId),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title={roadmap ? `Plan for ${roadmap.role.name}` : "Build your career roadmap"}
        description="Every stage comes from the gap between this role and your evidence. Regenerating keeps finished milestones."
        initials={viewer.initials}
        actions={
          roadmap ? (
            <GenerateRoadmapButton slug={roadmap.role.slug} hasRoadmap label="Regenerate plan" />
          ) : (
            <Link href="/career/roles" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep">
              <Icon name="target" className="h-3.5 w-3.5" /> Choose a target role
            </Link>
          )
        }
      />
      <CareerTabs active="/career/roadmap" />

      {!roadmap ? (
        <div className="mt-5">
          <EmptyState
            icon="target"
            title={careerProfile.targetRoles.length > 0 ? "No active roadmap yet" : "No target role yet"}
            description={
              careerProfile.targetRoles.length > 0
                ? `Your target is ${careerProfile.targetRoles[0]?.name}. Build the plan from that role.`
                : "Pick a role in the catalogue. The plan only includes skills you still need evidence for."
            }
            action={
              careerProfile.targetRoleIds[0] ? (
                <GenerateRoadmapButton slug={careerProfile.targetRoleIds[0]} hasRoadmap={false} />
              ) : (
                <Link href="/career/roles" className="text-[12px] font-semibold text-teal-deep underline">
                  Open the role catalogue
                </Link>
              )
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Target" value={roadmap.role.name} hint={roadmap.role.domain} />
            <Metric label="Progress" value={`${roadmap.progress.percent}%`} hint={`${roadmap.progress.completed} of ${roadmap.progress.total}`} />
            <Metric label="Readiness" value={`${roadmap.readiness.score}%`} hint="Evidence-based" />
            <Metric label="Plan length" value={`${roadmap.horizonDays} days`} hint="Roughly 2 focused hours a day" />
          </section>

          <section className="mt-4 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
            <Panel>
              <PanelHeader
                title="Milestones"
                description="Complete a milestone only with a note or a link to your work."
                icon="clipboard"
                action={<Badge tone="teal">Version {roadmap.version}</Badge>}
              />
              <Progress value={roadmap.progress.percent} className="mt-3" />
              <RoadmapBoard milestones={roadmap.milestones} />
            </Panel>

            <div className="space-y-4">
              <Panel>
                <PanelHeader title="Readiness now" description="Updates as milestones close" icon="chart" />
                <p className="tabular mt-2 text-[26px] leading-none font-bold text-teal-deep">{roadmap.readiness.score}%</p>
                <div className="mt-3 space-y-2">
                  {roadmap.readiness.components.map((component) => (
                    <div key={component.key}>
                      <div className="flex items-baseline justify-between text-[11px]">
                        <span className="text-slate-ink">{component.label}</span>
                        <span className="tabular font-semibold text-ink">{component.value}%</span>
                      </div>
                      <Progress
                        value={component.value}
                        height="h-1.5"
                        className="mt-1"
                        tone={component.status === "weak" ? "amber" : component.status === "strong" ? "positive" : "teal"}
                      />
                    </div>
                  ))}
                </div>
                {roadmap.readiness.priority ? (
                  <p className="mt-3 text-[11px] leading-relaxed text-[#92400e]">
                    Priority: <strong>{roadmap.readiness.priority.action}</strong>
                  </p>
                ) : null}
              </Panel>

              <Panel>
                <PanelHeader title="Version history" description="Older plans stay available" icon="layers" />
                <ul className="mt-2 space-y-1.5">
                  {roadmap.versions.map((version) => (
                    <li key={version.version} className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="text-slate-ink">
                        v{version.version}
                        {version.version === roadmap.version ? " · active" : ""}
                      </span>
                      <span className="text-slate-ink">
                        {version.completed}/{version.total} done ·{" "}
                        {new Date(version.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
                  A new version copies completed milestones by title. Nothing is deleted.
                </p>
              </Panel>

              <Panel className="bg-ink text-white">
                <p className="text-[10.5px] font-semibold tracking-[0.1em] text-teal uppercase">Honest note</p>
                <p className="mt-2 text-[11.5px] leading-relaxed text-white/70">
                  Plan lengths are estimates for planning, not a promise of a job. Employer
                  requirements change, and interviews decide hiring.
                </p>
              </Panel>
            </div>
          </section>
        </>
      )}
    </>
  );
}
