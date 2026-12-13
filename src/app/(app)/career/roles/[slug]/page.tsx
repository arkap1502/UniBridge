import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs } from "@/components/app/career-tabs";
import { GenerateRoadmapButton, SetTargetButton } from "@/components/app/career-actions";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { EVIDENCE_STRENGTH_LABEL } from "@/lib/career/evidence";
import { getCareerRoleDetail } from "@/lib/career/intelligence";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Career role" };
export const dynamic = "force-dynamic";

const OUTLOOK_TONE: Record<string, "green" | "teal" | "amber" | "grey"> = {
  STRONG: "green",
  MODERATE: "teal",
  LIMITED: "amber",
  UNKNOWN: "grey",
};

export default async function CareerRolePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader eyebrow="Career" title="Career role" initials={viewer.initials} />
        <CareerTabs active="/career/roles" />
        <Panel className="mt-5">
          <p className="text-[12.5px] text-slate-ink">Sign in to see your evidence for this role.</p>
        </Panel>
      </>
    );
  }

  let role;
  try {
    role = await getCareerRoleDetail(userId, collegeId, slug);
  } catch {
    notFound();
  }

  const readiness = role.readinessDetail;

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
        <Link href="/career/roles" className="font-medium hover:text-teal-deep">Career roles</Link>
        <Icon name="chevronRight" className="h-3 w-3 text-muted" />
        <span className="truncate text-ink">{role.name}</span>
      </nav>

      <PageHeader
        eyebrow={`${role.domain} · ${role.outlookLabel}`}
        title={role.name}
        description={role.summary}
        initials={viewer.initials}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SetTargetButton slug={role.slug} isTarget={role.isTarget} variant="quiet" />
            <GenerateRoadmapButton slug={role.slug} hasRoadmap={readiness.components.some((row) => row.key === "interview" && row.value > 0)} />
          </div>
        }
      />
      <CareerTabs active="/career/roles" />

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="What this role does" icon="briefcase" />
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-ink">{role.entryPath}</p>

            <h3 className="mt-4 text-[12.5px] font-bold text-ink">Required skills and your evidence</h3>
            <ul className="mt-2 divide-y divide-line-soft">
              {role.coverage.map((row) => (
                <li key={row.skill} className="flex flex-wrap items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-ink">{row.skill}</p>
                    {row.sources.length > 0 ? (
                      <ul className="mt-0.5 space-y-0.5">
                        {row.sources.map((source) => (
                          <li key={`${source.kind}-${source.label}`} className="text-[10.5px] text-slate-ink">
                            {source.label}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-0.5 text-[10.5px] text-muted">No evidence yet</p>
                    )}
                  </div>
                  <Badge
                    tone={
                      row.strength === "DEMONSTRATED"
                        ? "green"
                        : row.strength === "SUPPORTED"
                          ? "teal"
                          : row.strength === "DECLARED"
                            ? "amber"
                            : row.strength === "WEAK"
                              ? "amber"
                              : "grey"
                    }
                  >
                    {row.strength === "MISSING"
                      ? "Missing"
                      : EVIDENCE_STRENGTH_LABEL[row.strength as keyof typeof EVIDENCE_STRENGTH_LABEL]}
                  </Badge>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Open roles from your college" description="Counted from live postings" icon="search" />
            {role.demand.openRoles === 0 ? (
              <p className="mt-2 text-[12px] leading-relaxed text-slate-ink">
                No open posting matches this role right now. That is a fact about your college&apos;s
                board, not about the market.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {role.demand.samples.map((job) => (
                  <li key={job.id}>
                    <Link href={`/jobs/${job.id}`} className="flex items-center justify-between gap-2 rounded-lg border border-line-soft px-2.5 py-1.5 hover:border-teal/40">
                      <span className="min-w-0 truncate text-[12px] font-medium text-ink">{job.title}</span>
                      <span className="shrink-0 text-[10.5px] text-slate-ink">{job.employerName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[10.5px] text-muted">
              {role.demand.openRoles} open · {role.demand.recentRoles} posted in the last 30 days
            </p>
          </Panel>

          <Panel>
            <PanelHeader title="How to build the skills" icon="layers" />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold text-ink">Typical projects</p>
                <ul className="mt-1 space-y-1 text-[11.5px] leading-relaxed text-slate-ink">
                  {role.projects.map((project) => <li key={project}>· {project}</li>)}
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-ink">Tools to learn</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {role.tools.map((tool) => <Badge key={tool} tone="grey">{tool}</Badge>)}
                </div>
                <p className="mt-2 text-[11px] font-semibold text-ink">Soft skills</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {role.softSkills.map((skill) => <Badge key={skill} tone="blue">{skill}</Badge>)}
                </div>
              </div>
            </div>
            {role.certifications.length > 0 ? (
              <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
                <span className="font-semibold text-ink">Certificates employers name: </span>
                {role.certifications.join(", ")}. A certificate is not a substitute for a project.
              </p>
            ) : null}
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
              <span className="font-semibold text-ink">Education: </span>{role.education}
            </p>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Readiness" description="Separate from the job match percentage" icon="chart" />
            <p className="tabular mt-2 text-[28px] leading-none font-bold text-teal-deep">{readiness.score}%</p>
            <p className="mt-1 text-[11px] text-slate-ink">
              {readiness.strongest.length > 0
                ? `Strong: ${readiness.strongest.join(", ")}`
                : "No component is strong yet."}
            </p>
            <div className="mt-3 space-y-2">
              {readiness.components.map((component) => (
                <div key={component.key}>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-slate-ink">{component.label} · {component.weight}%</span>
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
            {readiness.priority ? (
              <div className="mt-3 rounded-xl bg-amber-tint/60 px-3 py-2">
                <p className="text-[10px] font-semibold tracking-[0.08em] text-[#92400e] uppercase">Highest priority</p>
                <p className="mt-0.5 text-[11.5px] font-semibold text-[#92400e]">{readiness.priority.label}</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#92400e]">{readiness.priority.action}</p>
              </div>
            ) : null}
          </Panel>

          <Panel>
            <PanelHeader title="Demand and outlook" icon="trending" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={OUTLOOK_TONE[role.outlook] ?? "grey"}>{role.outlookLabel}</Badge>
              <Badge tone="grey">{role.demand.openRoles} open here</Badge>
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">{role.outlookNote}</p>
            {role.source ? (
              <div className="mt-2 border-t border-line-soft pt-2 text-[10.5px] leading-relaxed text-muted">
                <p>
                  Source:{" "}
                  <a href={role.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-deep underline">
                    {role.source.name}
                  </a>
                </p>
                <p>
                  {role.source.publisher}
                  {role.source.publishedAt ? ` · ${role.source.publishedAt}` : ""} · {role.source.scope}
                  {role.outlookHorizon ? ` · ${role.outlookHorizon}` : ""}
                </p>
              </div>
            ) : null}
          </Panel>

          {role.related.length > 0 ? (
            <Panel>
              <PanelHeader title="Related roles" icon="layers" />
              <ul className="mt-2 space-y-1.5">
                {role.related.map((row) => (
                  <li key={row.slug}>
                    <Link href={`/career/roles/${row.slug}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-mist">
                      <span className="text-[12px] font-medium text-ink">{row.name}</span>
                      <span className="text-[10.5px] text-slate-ink">{row.readiness}%</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </section>
    </>
  );
}
