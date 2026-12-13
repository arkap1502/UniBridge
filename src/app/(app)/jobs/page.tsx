import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { JobSaveButton } from "@/components/app/student-actions";
import { Badge, EmptyState, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { listJobs } from "@/lib/student/jobs";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Jobs for you" };
export const dynamic = "force-dynamic";

type Filters = {
  q?: string;
  type?: "JOB" | "INTERNSHIP";
  remote?: "true";
  saved?: "true";
};

function readFilters(params: Record<string, string | string[] | undefined>): Filters {
  const one = (key: string) => {
    const value = params[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  };
  const type = one("type");
  return {
    q: one("q"),
    type: type === "JOB" || type === "INTERNSHIP" ? type : undefined,
    remote: one("remote") === "true" ? "true" : undefined,
    saved: one("saved") === "true" ? "true" : undefined,
  };
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireStudent();
  const params = await searchParams;
  const filters = readFilters(params);
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  let jobs = [] as Awaited<ReturnType<typeof listJobs>>;
  let error: string | null = null;
  if (userId !== "preview" && collegeId) {
    try {
      jobs = await listJobs(userId, collegeId, filters);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Could not load jobs.";
    }
  }

  const eligible = jobs.filter((job) => job.match.eligible);
  const chips = [
    { label: "All roles", href: "/jobs", active: !filters.type && !filters.remote && !filters.saved },
    { label: "Jobs", href: "/jobs?type=JOB", active: filters.type === "JOB" },
    { label: "Internships", href: "/jobs?type=INTERNSHIP", active: filters.type === "INTERNSHIP" },
    { label: "Remote", href: "/jobs?remote=true", active: filters.remote === "true" },
    { label: "Saved", href: "/jobs?saved=true", active: filters.saved === "true" },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Jobs for you"
        description="Ranked by your domain, skills, scores and practice. The same signals your placement cell sees."
        initials={viewer.initials}
        actions={
          <Link
            href="/applications"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
          >
            <Icon name="clipboard" className="h-3.5 w-3.5" /> My applications
          </Link>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[268px_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Filters" icon="sliders" />
            <form action="/jobs" method="get" className="mt-3 space-y-2.5">
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink">Search</span>
                <input
                  name="q"
                  defaultValue={filters.q ?? ""}
                  placeholder="Title, employer…"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
                />
              </label>
              {filters.type ? <input type="hidden" name="type" value={filters.type} /> : null}
              {filters.remote ? <input type="hidden" name="remote" value="true" /> : null}
              {filters.saved ? <input type="hidden" name="saved" value="true" /> : null}
              <button
                type="submit"
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-teal text-[12px] font-semibold text-white transition hover:bg-teal-deep"
              >
                <Icon name="search" className="h-3.5 w-3.5" /> Apply filters
              </button>
            </form>
            <p className="mt-3 text-[10.5px] leading-relaxed text-slate-ink">
              Match score: domain 30%, skills 25%, performance 20%, progress 15%, preferences 10%.
            </p>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.1em] text-teal uppercase">Tip</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-white/70">
              Add the skills each role asks for to your resume. Skills are a quarter of your match
              score.
            </p>
            <Link href="/resume" className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-teal">
              Open resume <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <Link
                  key={chip.label}
                  href={chip.href}
                  className={
                    chip.active
                      ? "inline-flex items-center rounded-full border border-ink bg-ink px-3 py-1.5 text-[12px] font-semibold text-white"
                      : "inline-flex items-center rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-ink hover:border-teal/40"
                  }
                >
                  {chip.label}
                </Link>
              ))}
            </div>
            <span className="text-[11.5px] text-slate-ink">
              {jobs.length} role{jobs.length === 1 ? "" : "s"} · {eligible.length} eligible
            </span>
          </div>

          {error ? (
            <div className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">
              {error}
            </div>
          ) : null}

          <div className="mt-4 space-y-3">
            {!error && jobs.length === 0 ? (
              <EmptyState
                icon="briefcase"
                title="No roles match these filters"
                description="Clear the filters, or ask your placement cell when the next drive opens."
              />
            ) : null}

            {jobs.map((job) => (
              <article key={job.id} className="app-card-interactive p-4 sm:p-5">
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
                      {!job.match.eligible ? <Badge tone="amber">Not eligible yet</Badge> : null}
                      {job.applied ? <Badge tone="green">Applied</Badge> : null}
                    </div>
                    <p className="mt-1 text-[12px] text-slate-ink">{job.meta}</p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <Badge tone="grey">{job.type === "INTERNSHIP" ? "Internship" : "Job"}</Badge>
                      {job.workMode ? <Badge tone="blue">{job.workMode.toLowerCase()}</Badge> : null}
                      {job.daysLeft !== null ? (
                        <Badge tone={job.daysLeft < 3 ? "amber" : "grey"}>
                          {job.daysLeft < 0
                            ? "Closed"
                            : job.daysLeft === 0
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

                    {job.match.missingSkills.length > 0 ? (
                      <p className="mt-2 text-[11px] text-slate-ink">
                        Missing skills: {job.match.missingSkills.slice(0, 5).join(", ")}
                      </p>
                    ) : null}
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
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
