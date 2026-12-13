import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs, Metric } from "@/components/app/career-tabs";
import { CareerProfileForm } from "@/components/app/career-profile-form";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader } from "@/components/app/ui";
import { ROLES } from "@/lib/career/catalogue";
import { buildCapabilityProfile } from "@/lib/career/capability";
import { getCareerProfile } from "@/lib/career/profile";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Career profile" };
export const dynamic = "force-dynamic";

export default async function CareerProfilePage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader eyebrow="Career" title="Career profile" initials={viewer.initials} />
        <CareerTabs active="/career/profile" />
        <Panel className="mt-5">
          <p className="text-[12.5px] text-slate-ink">Sign in to edit your career profile.</p>
        </Panel>
      </>
    );
  }

  const [profile, capability] = await Promise.all([
    getCareerProfile(userId),
    buildCapabilityProfile(userId, collegeId),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Career profile"
        description="The target roles and goals the recommendation and roadmap engines read. Only study and career data is used."
        initials={viewer.initials}
      />
      <CareerTabs active="/career/profile" />

      <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Domain" value={capability.domain} hint="From your student profile" />
        <Metric label="Target roles" value={String(profile.targetRoleIds.length)} hint="Up to five" />
        <Metric label="Skills" value={String(capability.skills.length)} hint="With any evidence" />
        <Metric label="Resume" value={`${capability.resume.completeness}%`} hint="Completeness" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader title="Goals and target roles" icon="target" />
          <CareerProfileForm
            roles={ROLES.map((role) => ({ slug: role.slug, name: role.name, domain: role.domain }))}
            initial={{
              goal: profile.goal ?? "",
              interests: profile.interests.join(", "),
              targetRoleIds: profile.targetRoleIds,
            }}
          />
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="What is used, and where" icon="shield" />
            <ul className="mt-2 space-y-2 text-[11.5px] leading-relaxed text-slate-ink">
              <li>
                <span className="font-semibold text-ink">Job match (30/25/20/15/10): </span>
                domain, resume skills, test average, streak and lesson progress, plus location and
                work-mode preferences.
              </li>
              <li>
                <span className="font-semibold text-ink">Readiness: </span>
                role skills with evidence, projects, test average, resume completeness,
                certificates and roadmap progress.
              </li>
              <li>
                <span className="font-semibold text-ink">Roadmap: </span>
                the role&apos;s required skills that you cannot yet evidence, plus fixed portfolio,
                interview and application stages.
              </li>
              <li>
                <span className="font-semibold text-ink">Never used: </span>
                gender, religion, caste, age, disability or any other sensitive trait.
              </li>
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Edit the inputs" icon="edit" />
            <div className="mt-2 space-y-1.5">
              <Link href="/resume" className="flex items-center justify-between rounded-lg border border-line-soft px-2.5 py-2 text-[11.5px] font-semibold text-ink hover:border-teal/40">
                Resume, skills, projects <Icon name="chevronRight" className="h-3.5 w-3.5 text-muted" />
              </Link>
              <Link href="/jobs/preferences" className="flex items-center justify-between rounded-lg border border-line-soft px-2.5 py-2 text-[11.5px] font-semibold text-ink hover:border-teal/40">
                Job preferences <Icon name="chevronRight" className="h-3.5 w-3.5 text-muted" />
              </Link>
              <Link href="/profile" className="flex items-center justify-between rounded-lg border border-line-soft px-2.5 py-2 text-[11.5px] font-semibold text-ink hover:border-teal/40">
                Student profile and domain <Icon name="chevronRight" className="h-3.5 w-3.5 text-muted" />
              </Link>
              <Link href="/privacy" className="flex items-center justify-between rounded-lg border border-line-soft px-2.5 py-2 text-[11.5px] font-semibold text-ink hover:border-teal/40">
                Resume visibility and privacy <Icon name="chevronRight" className="h-3.5 w-3.5 text-muted" />
              </Link>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Chosen targets" icon="briefcase" />
            {profile.targetRoles.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-slate-ink">No target role yet.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile.targetRoles.map((role) => (
                  <Badge key={role.slug} tone="teal">{role.name}</Badge>
                ))}
              </div>
            )}
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              {profile.updatedAt
                ? `Last saved ${new Date(profile.updatedAt).toLocaleString("en-GB")}.`
                : "Not saved yet."}
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
