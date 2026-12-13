import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { ProgressRing } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { ApplyForm, JobSaveButton, ReportJobButton, ShareJobButton } from "@/components/app/student-actions";
import { JobCard } from "@/components/app/job-card";
import { Badge, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { getJob } from "@/lib/student/jobs";
import { searchJobs } from "@/lib/student/job-search";
import { getResume } from "@/lib/student/resume";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Job details" };
export const dynamic = "force-dynamic";

const WEIGHTS = [
  { key: "domain", label: "Domain fit", max: 30 },
  { key: "skills", label: "Skills fit", max: 25 },
  { key: "performance", label: "Performance", max: 20 },
  { key: "progress", label: "Practice progress", max: 15 },
  { key: "preferences", label: "Preferences", max: 10 },
] as const;

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <Panel>
        <p className="text-[13px] font-semibold text-ink">Sign in to see this role</p>
        <p className="mt-1 text-[12px] text-slate-ink">
          Job details are only available to approved students.
        </p>
      </Panel>
    );
  }

  let job;
  try {
    job = await getJob(userId, collegeId, id);
  } catch {
    notFound();
  }

  const [resume, similar] = await Promise.all([
    getResume(userId).catch(() => null),
    searchJobs(userId, collegeId, { domain: job.domain ?? undefined, sort: "match" }).catch(() => null),
  ]);
  const similarJobs = (similar?.rows ?? []).filter((row) => row.id !== job.id).slice(0, 3);

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
        <Link href="/jobs" className="font-medium hover:text-teal-deep">
          Jobs
        </Link>
        <Icon name="chevronRight" className="h-3 w-3 text-muted" />
        <span className="truncate text-ink">{job.title}</span>
      </nav>

      <PageHeader
        eyebrow={`${job.type === "INTERNSHIP" ? "Internship" : "Job"} · ${job.employer}`}
        title={job.title}
        description={`${job.location ?? "Location not set"} · Posted by your placement cell`}
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <ShareJobButton jobId={job.id} />
            <JobSaveButton jobId={job.id} initialSaved={job.saved} label />
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">{job.type === "INTERNSHIP" ? "Internship" : "Job"}</Badge>
              {job.companyVerified ? <Badge tone="teal">Verified employer</Badge> : null}
              {job.employmentType ? (
                <Badge tone="grey">{job.employmentType.replace("_", "-").toLowerCase()}</Badge>
              ) : null}
              {job.experienceLevel ? <Badge tone="grey">{job.experienceLevel.toLowerCase()}</Badge> : null}
              {job.workMode ? <Badge tone="grey">{job.workMode}</Badge> : null}
              {job.applyByLabel ? <Badge tone="teal">Closes {job.applyByLabel}</Badge> : null}
              {job.external ? <Badge tone="blue">External listing</Badge> : null}
              {job.isOpen ? <Badge tone="green">Open</Badge> : <Badge tone="red">Closed</Badge>}
            </div>

            <h2 className="mt-4 text-[15px] font-bold text-ink">About the role</h2>
            <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-slate-ink">
              {job.description}
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
              {job.companyId ? (
                <Link href={`/companies/${job.companyId}`} className="inline-flex items-center gap-1 text-[12px] font-semibold text-teal-deep">
                  <Icon name="building" className="h-3.5 w-3.5" /> View company profile
                </Link>
              ) : <span />}
              <ReportJobButton jobId={job.id} />
            </div>

            <h2 className="mt-5 text-[15px] font-bold text-ink">Skills needed</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {job.requiredSkills.length === 0 ? (
                <span className="text-[12px] text-slate-ink">No specific skills listed.</span>
              ) : (
                job.requiredSkills.map((skill) => (
                  <Badge key={skill} tone={job.match.matchedSkills.includes(skill) ? "teal" : "grey"}>
                    {skill}
                  </Badge>
                ))
              )}
            </div>

            <dl className="mt-5 grid gap-2 border-t border-line-soft pt-4 sm:grid-cols-2">
              <Row label="Employer" value={job.employer} />
              <Row
                label="Salary"
                value={
                  job.salaryMin !== null
                    ? `₹${job.salaryMin}${job.salaryMax !== null ? `–₹${job.salaryMax}` : "+"}`
                    : "Not provided"
                }
              />
              <Row label="Experience" value={job.experienceLevel ?? "Not specified"} />
              <Row label="Posted" value={job.postedLabel} />
              <Row label="Location" value={job.location ?? "Not specified"} />
              <Row label="Work mode" value={job.workMode ?? "Not specified"} />
              <Row label="Pay" value={job.payText ?? "Not specified"} />
              <Row label="Application deadline" value={job.applyByLabel ?? "Open until filled"} />
              <Row
                label="Minimum average score"
                value={job.minScore !== null ? `${job.minScore}%` : "No minimum"}
              />
              <Row
                label="Graduation year"
                value={job.graduationYear !== null ? `${job.graduationYear}` : "Any year"}
              />
            </dl>

            {job.infoUrl ? (
              <a
                href={job.infoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep"
              >
                Employer information <Icon name="arrowUpRight" className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </Panel>

          <Panel>
            <PanelHeader title="Why this score" description="How your profile adds up" icon="chart" />
            <div className="mt-4 space-y-3">
              {WEIGHTS.map((row) => {
                const value = job.match.reasons[row.key];
                return (
                  <div key={row.key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11.5px] text-slate-ink">{row.label}</span>
                      <span className="tabular text-[11.5px] font-semibold text-ink">
                        {value} / {row.max}
                      </span>
                    </div>
                    <Progress value={(value / row.max) * 100} height="h-1.5" className="mt-1.5" />
                  </div>
                );
              })}
            </div>
            {job.match.missingSkills.length > 0 ? (
              <p className="mt-4 rounded-xl bg-amber-tint/60 px-3 py-2 text-[11.5px] text-[#92400e]">
                Add these skills to your resume to improve your match:{" "}
                <strong>{job.match.missingSkills.join(", ")}</strong>
              </p>
            ) : (
              <p className="mt-4 rounded-xl bg-teal-tint/60 px-3 py-2 text-[11.5px] text-teal-deep">
                You already list every skill this role asks for.
              </p>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <div className="flex items-center gap-3">
              <ProgressRing value={job.match.score} size={84} stroke={8} caption="match" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink">
                  {job.match.eligible ? "Eligible to apply" : "Not eligible yet"}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-ink">
                  {job.match.eligible
                    ? "Your domain, scores and year clear every requirement."
                    : "Check the eligibility notes below."}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 text-[11.5px]">
              <p className="flex items-center gap-1.5 text-slate-ink">
                <Icon name={job.isOpen ? "checkCircle" : "alert"} className="h-3.5 w-3.5 text-teal" />
                {job.isOpen ? "Accepting applications" : "No longer accepting applications"}
              </p>
              <p className="flex items-center gap-1.5 text-slate-ink">
                <Icon
                  name={job.minScore === null ? "checkCircle" : "target"}
                  className="h-3.5 w-3.5 text-teal"
                />
                {job.minScore === null
                  ? "No minimum score"
                  : `Minimum average score ${job.minScore}%`}
              </p>
              <p className="flex items-center gap-1.5 text-slate-ink">
                <Icon name="graduation" className="h-3.5 w-3.5 text-teal" />
                {job.graduationYear === null
                  ? "Any graduation year"
                  : `Graduating in ${job.graduationYear}`}
              </p>
            </div>

            <div className="mt-5 border-t border-line-soft pt-4">
              {job.external ? (
                <>
                  <p className="text-[11.5px] leading-relaxed text-slate-ink">
                    This role comes from an external job feed. You apply on the employer&apos;s own
                    site, so UniBridge cannot track it as sent.
                  </p>
                  {job.externalUrl ? (
                    <a
                      href={job.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-lg bg-ink px-4 text-[12.5px] font-semibold text-white transition hover:bg-ink-soft"
                    >
                      Open employer application
                      <Icon name="arrowUpRight" className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <p className="mt-2 rounded-lg bg-amber-tint/60 px-3 py-2 text-[11.5px] text-[#92400e]">
                      The employer link is not available. Ask your placement cell for the source.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <ApplyForm
                    jobId={job.id}
                    eligible={job.match.eligible}
                    applied={job.applied}
                    hasResume={Boolean(resume?.id)}
                  />
                  <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
                    <Icon name="shield" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                    Your college placement cell is notified when you apply.
                  </p>
                </>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Your resume" icon="resume" />
            <p className="mt-2 text-[12px] leading-relaxed text-slate-ink">
              {resume?.id
                ? `Completeness ${resume.completeness.percent}%. ${resume.skills.length} skills listed.`
                : "You have not created a resume yet. You need one to apply."}
            </p>
            <Link
              href="/resume"
              className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[12px] font-semibold text-ink transition hover:border-teal/50 hover:text-teal-deep"
            >
              {resume?.id ? "Edit resume" : "Create resume"}
            </Link>
          </Panel>
        </div>
      </section>
      {similarJobs.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-3 text-[15px] font-bold text-ink">Similar jobs</h2>
          <div className="grid gap-3">
            {similarJobs.map((row) => (
              <JobCard key={row.id} job={row} />
            ))}
          </div>
        </section>
      ) : null}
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
