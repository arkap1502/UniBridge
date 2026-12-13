import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { JobCard } from "@/components/app/job-card";
import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader } from "@/components/app/ui";
import { getCompanyProfile } from "@/lib/student/job-search";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Company profile" };
export const dynamic = "force-dynamic";

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <Panel>
        <p className="text-[13px] font-semibold text-ink">Sign in to see company profiles</p>
      </Panel>
    );
  }

  let company;
  try {
    company = await getCompanyProfile(userId, collegeId, id);
  } catch {
    notFound();
  }

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
        <Link href="/jobs" className="font-medium hover:text-teal-deep">Jobs</Link>
        <Icon name="chevronRight" className="h-3 w-3 text-muted" />
        <span className="truncate text-ink">{company.name}</span>
      </nav>

      <PageHeader
        eyebrow={company.industry ?? "Employer"}
        title={company.name}
        description={company.location ?? "Location not provided"}
        initials={viewer.initials}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <div className="flex flex-wrap items-center gap-2">
              {company.verified ? (
                <Badge tone="teal">Verified employer</Badge>
              ) : (
                <Badge tone="grey">Not verified by UniBridge</Badge>
              )}
              {company.industry ? <Badge tone="blue">{company.industry}</Badge> : null}
            </div>
            <h2 className="mt-4 text-[15px] font-bold text-ink">About the company</h2>
            <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-slate-ink">
              {company.description ?? "Your placement cell has not added a company description yet."}
            </p>
            <dl className="mt-4 grid gap-2 border-t border-line-soft pt-4 sm:grid-cols-2">
              <Row label="Location" value={company.location ?? "Not provided"} />
              <Row label="Company size" value={company.size ?? "Not provided"} />
              <Row label="Industry" value={company.industry ?? "Not provided"} />
              <Row label="Closed roles" value={`${company.closedRoles}`} />
            </dl>
            {company.website ? (
              <a
                href={company.website}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep"
              >
                Company website <Icon name="arrowUpRight" className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </Panel>

          <div>
            <h2 className="mb-3 text-[15px] font-bold text-ink">Open roles at {company.name}</h2>
            <div className="space-y-3">
              {company.openRoles.length === 0 ? (
                <EmptyState icon="briefcase" title="No open roles" description="Check back when your placement cell adds a new drive." />
              ) : (
                company.openRoles.map((job) => <JobCard key={job.id} job={job} />)
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="How this profile is built" icon="shield" />
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
              Details come from your placement cell's drive records. UniBridge does not invent company facts.
              A verified badge appears only when staff mark the employer as verified.
            </p>
          </Panel>
          <Panel>
            <PanelHeader title="Your match" icon="target" />
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
              Open a role to see its match score and the skills you are missing.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-[11.5px] text-slate-ink">{label}</dt>
      <dd className="text-right text-[12px] font-semibold text-ink">{value}</dd>
    </div>
  );
}
