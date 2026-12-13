import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs, Metric } from "@/components/app/career-tabs";
import { SetTargetButton } from "@/components/app/career-actions";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { DOMAIN_GROUPS } from "@/lib/career/catalogue";
import { listCareerRoles } from "@/lib/career/intelligence";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Career roles" };
export const dynamic = "force-dynamic";

const OUTLOOK_TONE: Record<string, "green" | "teal" | "grey" | "amber"> = {
  STRONG: "green",
  MODERATE: "teal",
  LIMITED: "amber",
  UNKNOWN: "grey",
};

export default async function CareerRolesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";
  const params = await searchParams;
  const domainParam = typeof params.domain === "string" ? params.domain : undefined;

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader eyebrow="Career" title="Career roles" description="The role catalogue is grouped by domain." initials={viewer.initials} />
        <CareerTabs active="/career/roles" />
        <Panel className="mt-5">
          <p className="text-[12.5px] text-slate-ink">Sign in to compare roles with your evidence.</p>
        </Panel>
      </>
    );
  }

  const view = await listCareerRoles(userId, collegeId, domainParam);

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Career roles in your domain"
        description="Each role lists the skills employers ask for. Readiness compares those skills with the evidence in your profile."
        initials={viewer.initials}
      />
      <CareerTabs active="/career/roles" />

      <section className="mt-4 flex flex-wrap gap-1.5">
        {DOMAIN_GROUPS.map((group) => {
          const active = group === view.domainGroup;
          return (
            <Link
              key={group}
              href={`/career/roles?domain=${encodeURIComponent(group)}`}
              className={
                active
                  ? "rounded-full border border-ink bg-ink px-2.5 py-1 text-[11px] font-semibold text-white"
                  : "rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-ink hover:border-teal/40"
              }
            >
              {group}
            </Link>
          );
        })}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric label="Domain" value={view.domainGroup} hint="From your profile or the filter" />
        <Metric label="Roles here" value={String(view.roles.length)} hint="Curated catalogue entries" />
        <Metric
          label="Your skills"
          value={String(view.profile.skills.filter((row) => row.strength !== "DECLARED").length)}
          hint="With evidence, not just declared"
        />
      </section>

      <section className="mt-5 grid gap-3 lg:grid-cols-2">
        {view.roles.map((role) => (
          <Panel key={role.slug} className="flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={`/career/roles/${role.slug}`} className="text-[14px] font-bold text-ink hover:text-teal-deep">
                  {role.name}
                </Link>
                <p className="mt-0.5 text-[11px] text-slate-ink">{role.domain}</p>
              </div>
              {role.isTarget ? <Badge tone="teal">Target</Badge> : null}
            </div>

            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">{role.summary}</p>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Badge tone="grey">{role.demand.openRoles} open role{role.demand.openRoles === 1 ? "" : "s"}</Badge>
              <Badge tone={OUTLOOK_TONE[role.outlook] ?? "grey"}>{role.outlookLabel}</Badge>
              <Badge tone="teal">Readiness {role.readiness}%</Badge>
            </div>

            <div className="mt-2.5">
              <div className="flex items-baseline justify-between text-[10.5px] text-slate-ink">
                <span>Skills with evidence</span>
                <span className="tabular font-semibold text-ink">
                  {role.matchedSkills.length}/{role.requiredSkills.length}
                </span>
              </div>
              <Progress value={role.coveragePercent} height="h-1.5" className="mt-1" />
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {role.requiredSkills.slice(0, 6).map((skill) => (
                <Badge key={skill} tone={role.matchedSkills.includes(skill) ? "teal" : "grey"}>
                  {skill}
                </Badge>
              ))}
            </div>

            {role.missingSkills.length > 0 ? (
              <p className="mt-2 text-[10.5px] leading-relaxed text-slate-ink">
                Missing: {role.missingSkills.slice(0, 4).join(", ")}
                {role.missingSkills.length > 4 ? ` and ${role.missingSkills.length - 4} more` : ""}
              </p>
            ) : null}

            <div className="mt-auto flex items-end justify-between gap-2 border-t border-line-soft pt-2.5">
              <Link href={`/career/roles/${role.slug}`} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
                Role detail <Icon name="arrowRight" className="h-3 w-3" />
              </Link>
              <SetTargetButton slug={role.slug} isTarget={role.isTarget} />
            </div>
          </Panel>
        ))}
      </section>

      <Panel className="mt-5">
        <PanelHeader
          title="Related paths from other domains"
          description="Roles that share skills with your domain. A strong future role can still be a poor fit today."
          icon="layers"
        />
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {view.otherDomains.map((role) => (
            <li key={role.slug} className="rounded-xl border border-line-soft px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/career/roles/${role.slug}`} className="text-[12px] font-semibold text-ink hover:text-teal-deep">
                  {role.name}
                </Link>
                <Badge tone="grey">{role.domain}</Badge>
              </div>
              <p className="mt-1 text-[10.5px] text-slate-ink">
                Readiness {role.readiness}% · {role.matchedSkills.length} of {role.requiredSkills.length} skills
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[10.5px] leading-relaxed text-muted">
          Open role counts cover your college&apos;s posted roles only. Outlook sentences come from
          the cited research on the Insights page. No role is guaranteed to grow.
        </p>
      </Panel>
    </>
  );
}
