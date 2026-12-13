import Link from "next/link";

import { Icon } from "@/components/app/icons";
import { JobSaveButton } from "@/components/app/student-actions";
import { Badge, Progress } from "@/components/app/ui";
import type { SearchJobRow } from "@/lib/student/job-search";

const TYPE_LABEL: Record<string, string> = {
  INTERNSHIP: "Internship",
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
};

export function JobCard({ job }: { job: SearchJobRow }) {
  const closed = !job.isOpen;
  const employment = TYPE_LABEL[job.employmentType ?? job.type] ?? "Job";

  return (
    <article className={`app-card-interactive p-4 sm:p-5 ${closed ? "opacity-80" : ""}`}>
      <div className="flex flex-wrap gap-4">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-[18px] font-bold text-teal-deep"
        >
          {job.employer.slice(0, 1).toUpperCase()}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] leading-tight font-bold text-ink">
              <Link href={`/jobs/${job.id}`} className="hover:text-teal-deep">
                {job.title}
              </Link>
            </h3>
            {job.companyVerified ? (
              <span title="Verified employer" className="inline-flex items-center gap-1">
                <Icon name="checkCircle" className="h-3.5 w-3.5 text-teal" />
                <span className="sr-only">Verified employer</span>
              </span>
            ) : null}
            {job.recent && !closed ? <Badge tone="teal">Recently posted</Badge> : null}
            {job.closingSoon && !closed ? <Badge tone="amber">Closing soon</Badge> : null}
            {job.match.score >= 70 && !closed ? <Badge tone="green">High match</Badge> : null}
            {!job.match.eligible && !closed ? <Badge tone="amber">Not eligible yet</Badge> : null}
            {job.applied ? <Badge tone="green">Applied</Badge> : null}
            {closed ? <Badge tone="red">Closed</Badge> : null}
          </div>

          <p className="mt-1 text-[12px] text-slate-ink">
            {job.companyId ? (
              <Link href={`/companies/${job.companyId}`} className="font-medium hover:text-teal-deep">
                {job.employer}
              </Link>
            ) : (
              job.employer
            )}
            {job.location ? ` · ${job.location}` : ""}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Badge tone="grey">{employment}</Badge>
            {job.workMode ? <Badge tone="blue">{job.workMode.toLowerCase()}</Badge> : null}
            {job.experienceLevel ? (
              <Badge tone="grey">{job.experienceLevel.toLowerCase()}</Badge>
            ) : null}
            {job.payText ? <Badge tone="green">{job.payText}</Badge> : null}
            {job.salaryMin !== null ? (
              <Badge tone="green">
                ₹{job.salaryMin}
                {job.salaryMax !== null ? `–₹${job.salaryMax}` : "+"}
              </Badge>
            ) : null}
            {job.daysLeft !== null && !closed ? (
              <Badge tone={job.daysLeft < 3 ? "amber" : "grey"}>
                {job.daysLeft === 0
                  ? "Closes today"
                  : `${job.daysLeft} day${job.daysLeft === 1 ? "" : "s"} left`}
              </Badge>
            ) : null}
            {job.requiredSkills.slice(0, 4).map((skill) => (
              <Badge key={skill} tone={job.match.matchedSkills.includes(skill) ? "teal" : "grey"}>
                {skill}
              </Badge>
            ))}
          </div>

          <p className="mt-2 text-[11px] text-muted">
            Posted {job.postedLabel}
            {job.applyByLabel ? ` · Apply by ${job.applyByLabel}` : ""}
            {job.match.missingSkills.length > 0
              ? ` · Missing: ${job.match.missingSkills.slice(0, 3).join(", ")}`
              : ""}
          </p>
        </div>

        <div className="flex w-full items-center justify-between gap-3 border-t border-line-soft pt-3 sm:w-[132px] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
          <div className="text-left sm:text-right">
            <p className="tabular text-[24px] leading-none font-bold text-teal-deep">
              {job.match.score}%
            </p>
            <p className="mt-1 text-[11px] text-slate-ink">match</p>
          </div>
          <div className="flex gap-2">
            <JobSaveButton jobId={job.id} initialSaved={job.saved} />
            <Link
              href={`/jobs/${job.id}`}
              className="inline-flex h-9 items-center justify-center rounded-lg bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
            >
              View
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-3.5 flex items-center gap-2 border-t border-line-soft pt-2.5">
        <Progress value={job.match.score} height="h-1.5" className="flex-1" />
        <span className="text-[10.5px] font-medium text-muted">{job.match.score}% fit</span>
      </div>
    </article>
  );
}
