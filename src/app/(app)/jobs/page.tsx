import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { JobCard } from "@/components/app/job-card";
import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader } from "@/components/app/ui";
import { getJobPreferences } from "@/lib/student/job-alerts";
import { searchJobs, type JobFilters, type JobSort } from "@/lib/student/job-search";
import { parseJobQuery } from "@/lib/student/smart-search";
import { getResume } from "@/lib/student/resume";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Jobs for you" };
export const dynamic = "force-dynamic";

type Params = Record<string, string | string[] | undefined>;

const TYPES = ["JOB", "INTERNSHIP"] as const;
const EMPLOYMENT = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"] as const;
const EXPERIENCE = ["INTERNSHIP", "FRESHER", "ENTRY", "ASSOCIATE", "MID", "SENIOR"] as const;
const MODES = ["REMOTE", "HYBRID", "ONSITE"] as const;
const SORTS: { value: JobSort; label: string }[] = [
  { value: "relevance", label: "Most relevant" },
  { value: "recent", label: "Most recent" },
  { value: "match", label: "Highest match" },
  { value: "deadline", label: "Deadline approaching" },
];

function one(params: Params, key: string): string | undefined {
  const value = params[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function pick<T extends readonly string[]>(value: string | undefined, allowed: T): T[number] | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T[number]) : undefined;
}

/** Keep every active filter when one value changes. */
function href(params: Params, overrides: Record<string, string | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value) query.set(key, value);
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
  query.delete("page");
  const text = query.toString();
  return text ? `/jobs?${text}` : "/jobs";
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const viewer = await requireStudent();
  const params = await searchParams;
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  const smartText = one(params, "smart");
  const smart = smartText ? parseJobQuery(smartText) : null;

  const explicitQ = one(params, "q");
  const filters: JobFilters = {
    q: explicitQ ?? smart?.filters.q,
    type: pick(one(params, "type"), TYPES),
    employmentType:
      pick(one(params, "employmentType"), EMPLOYMENT) ?? smart?.filters.employmentType,
    experienceLevel:
      pick(one(params, "experienceLevel"), EXPERIENCE) ?? smart?.filters.experienceLevel,
    workMode: pick(one(params, "workMode"), MODES) ?? smart?.filters.workMode,
    location: one(params, "location") ?? smart?.filters.location,
    company: one(params, "company"),
    domain: one(params, "domain") ?? smart?.filters.domain,
    minMatch: one(params, "minMatch") ? Number(one(params, "minMatch")) : undefined,
    minSalary: one(params, "minSalary") ? Number(one(params, "minSalary")) : undefined,
    postedWithin: one(params, "postedWithin") ? Number(one(params, "postedWithin")) : undefined,
    deadline: pick(one(params, "deadline"), ["open", "soon", "closed"] as const),
    verified: one(params, "verified") === "true",
    sort: pick(one(params, "sort"), ["relevance", "recent", "match", "deadline"] as const),
    page: one(params, "page") ? Math.max(1, Number(one(params, "page"))) : 1,
  };

  let result = null;
  let resume = null;
  let preferences = null;
  let error: string | null = null;
  if (userId !== "preview" && collegeId) {
    try {
      [result, resume, preferences] = await Promise.all([
        searchJobs(userId, collegeId, filters),
        getResume(userId),
        getJobPreferences(userId),
      ]);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Could not load jobs.";
    }
  }

  const rows = result?.rows ?? [];
  const activeChips: { label: string; href: string }[] = [];
  if (filters.q) activeChips.push({ label: `“${filters.q}”`, href: href(params, { q: undefined, smart: undefined }) });
  if (filters.type) activeChips.push({ label: filters.type === "JOB" ? "Jobs" : "Internships", href: href(params, { type: undefined }) });
  if (filters.employmentType) activeChips.push({ label: filters.employmentType.replace("_", "-").toLowerCase(), href: href(params, { employmentType: undefined }) });
  if (filters.experienceLevel) activeChips.push({ label: filters.experienceLevel.toLowerCase(), href: href(params, { experienceLevel: undefined }) });
  if (filters.workMode) activeChips.push({ label: filters.workMode.toLowerCase(), href: href(params, { workMode: undefined }) });
  if (filters.location) activeChips.push({ label: filters.location, href: href(params, { location: undefined }) });
  if (filters.company) activeChips.push({ label: filters.company, href: href(params, { company: undefined }) });
  if (filters.domain) activeChips.push({ label: filters.domain, href: href(params, { domain: undefined }) });
  if (filters.minMatch) activeChips.push({ label: `${filters.minMatch}%+ match`, href: href(params, { minMatch: undefined }) });
  if (filters.minSalary)
    activeChips.push({
      label: `₹${filters.minSalary.toLocaleString("en-IN")}+ salary`,
      href: href(params, { minSalary: undefined }),
    });
  if (filters.postedWithin) activeChips.push({ label: `Last ${filters.postedWithin} days`, href: href(params, { postedWithin: undefined }) });
  if (filters.deadline) activeChips.push({ label: `Deadline: ${filters.deadline}`, href: href(params, { deadline: undefined }) });
  if (filters.verified) activeChips.push({ label: "Verified employers", href: href(params, { verified: undefined }) });

  const missingSkills = [...new Set(rows.flatMap((row) => row.match.missingSkills))].slice(0, 5);

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Jobs for you"
        description="Search every opening from your placement cell. Match scores use your domain, skills, scores, practice and preferences."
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

      <section className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[220px_minmax(0,1fr)_260px]">
        {/* ------------------------------------------------------- sidebar */}
        <div className="space-y-4">
          <Panel padded={false} className="p-2">
            <nav aria-label="Job search" className="space-y-0.5">
              {[
                { label: "All jobs", href: "/jobs", icon: "briefcase" as const, active: !filters.saved },
                { label: "Saved jobs", href: "/jobs/saved", icon: "star" as const, active: false },
                { label: "Job alerts", href: "/jobs/alerts", icon: "bell" as const, active: false },
                { label: "My applications", href: "/applications", icon: "clipboard" as const, active: false },
                { label: "Preferences", href: "/jobs/preferences", icon: "sliders" as const, active: false },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    item.active
                      ? "flex items-center gap-2 rounded-lg bg-teal-tint px-2.5 py-2 text-[12px] font-semibold text-teal-deep"
                      : "flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-medium text-slate-ink hover:bg-mist hover:text-ink"
                  }
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                  {item.label}
                </Link>
              ))}
            </nav>
          </Panel>

          <Panel>
            <PanelHeader title="Filters" icon="sliders" />
            <form action="/jobs" method="get" className="mt-3 space-y-2.5">
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink">Keywords</span>
                <input
                  name="q"
                  defaultValue={explicitQ ?? ""}
                  placeholder="Title, skill, employer"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
                />
              </label>
              <Field label="Employment type" name="employmentType" defaultValue={filters.employmentType} options={[
                ["FULL_TIME", "Full-time"], ["PART_TIME", "Part-time"], ["INTERNSHIP", "Internship"], ["CONTRACT", "Contract"],
              ]} />
              <Field label="Experience" name="experienceLevel" defaultValue={filters.experienceLevel} options={[
                ["INTERNSHIP", "Internship"], ["FRESHER", "Fresher"], ["ENTRY", "Entry level"], ["ASSOCIATE", "Associate"], ["MID", "Mid-level"], ["SENIOR", "Senior"],
              ]} />
              <Field label="Work mode" name="workMode" defaultValue={filters.workMode} options={[
                ["REMOTE", "Remote"], ["HYBRID", "Hybrid"], ["ONSITE", "On-site"],
              ]} />
              <Field label="Date posted" name="postedWithin" defaultValue={filters.postedWithin?.toString()} options={[
                ["1", "24 hours"], ["7", "7 days"], ["30", "30 days"],
              ]} />
              <Field label="Application deadline" name="deadline" defaultValue={filters.deadline} options={[
                ["open", "Still open"], ["soon", "Closes in 7 days"], ["closed", "Closed"],
              ]} />
              <Field label="Location" name="location" defaultValue={filters.location} options={(result?.locations ?? []).map((value) => [value, value])} />
              <Field label="Company" name="company" defaultValue={filters.company} options={(result?.companies ?? []).map((value) => [value, value])} />
              <Field label="Domain" name="domain" defaultValue={filters.domain} options={(result?.domains ?? []).map((value) => [value, value])} />
              <Field label="Minimum match" name="minMatch" defaultValue={filters.minMatch?.toString()} options={[
                ["40", "40% or more"], ["50", "50% or more"], ["60", "60% or more"], ["70", "70% or more"], ["80", "80% or more"],
              ]} />
              <Field label="Minimum salary" name="minSalary" defaultValue={filters.minSalary?.toString()} options={[
                ["300000", "₹3,00,000 a year"], ["600000", "₹6,00,000 a year"], ["1000000", "₹10,00,000 a year"], ["1500000", "₹15,00,000 a year"],
              ]} />
              <label className="flex items-center gap-2 text-[11.5px] font-medium text-ink">
                <input type="checkbox" name="verified" value="true" defaultChecked={filters.verified} className="h-3.5 w-3.5 accent-teal" />
                Verified employers only
              </label>
              {filters.sort ? <input type="hidden" name="sort" value={filters.sort} /> : null}
              <button
                type="submit"
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-teal text-[12px] font-semibold text-white transition hover:bg-teal-deep"
              >
                <Icon name="search" className="h-3.5 w-3.5" /> Apply filters
              </button>
              {activeChips.length > 0 ? (
                <Link href="/jobs" className="block text-center text-[11px] font-semibold text-teal-deep underline">
                  Clear all filters
                </Link>
              ) : null}
            </form>
            <p className="mt-3 text-[10.5px] leading-relaxed text-slate-ink">
              Match: domain 30%, skills 25%, performance 20%, progress 15%, preferences 10%. No personal traits are used.
            </p>
          </Panel>
        </div>

        {/* -------------------------------------------------------- results */}
        <div className="min-w-0">
          <form action="/jobs" method="get" className="rounded-xl border border-line bg-white p-3">
            <label htmlFor="smart-search" className="text-[11px] font-semibold text-ink">
              Smart search
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="smart-search"
                name="smart"
                defaultValue={smartText ?? ""}
                placeholder="I want a remote Python internship in Kolkata for freshers"
                className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none focus:border-teal"
              />
              <button
                type="submit"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-4 text-[12px] font-semibold text-white transition hover:bg-ink/90"
              >
                <Icon name="sparkles" className="h-4 w-4" /> Search
              </button>
            </div>
            <p className="mt-1.5 text-[10.5px] text-muted">
              Keyword matching, not AI. Add filters below for exact results.
            </p>
            {smart && smart.detected.length > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] font-semibold text-slate-ink">Read as:</span>
                {smart.detected.map((item) => (
                  <span key={`${item.label}-${item.value}`} className="rounded-full bg-mist px-2 py-0.5 text-[10.5px] text-ink">
                    {item.label}: {item.value}
                  </span>
                ))}
              </div>
            ) : null}
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-ink">
              {result?.total ?? 0} role{(result?.total ?? 0) === 1 ? "" : "s"}
              {filters.saved ? " saved" : ""}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {SORTS.map((sort) => (
                <Link
                  key={sort.value}
                  href={href(params, { sort: sort.value === "relevance" ? undefined : sort.value })}
                  className={
                    (filters.sort ?? "relevance") === sort.value
                      ? "rounded-full border border-ink bg-ink px-2.5 py-1 text-[10.5px] font-semibold text-white"
                      : "rounded-full border border-line bg-white px-2.5 py-1 text-[10.5px] font-semibold text-slate-ink hover:border-teal/40"
                  }
                >
                  {sort.label}
                </Link>
              ))}
            </div>
          </div>

          {activeChips.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {activeChips.map((chip) => (
                <Link
                  key={chip.label}
                  href={chip.href}
                  className="inline-flex items-center gap-1 rounded-full border border-teal/30 bg-teal-tint/60 px-2.5 py-1 text-[10.5px] font-semibold text-teal-deep"
                >
                  {chip.label} <Icon name="x" className="h-3 w-3" />
                </Link>
              ))}
            </div>
          ) : null}

          {error ? (
            <div className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">
              {error}{" "}
              <Link href="/jobs" className="font-semibold underline">
                Try again
              </Link>
            </div>
          ) : null}

          <div className="mt-4 space-y-3">
            {!error && rows.length === 0 ? (
              <EmptyState
                icon="briefcase"
                title="No roles match these filters"
                description="Clear some filters, or save an alert so new roles reach you."
                action={<Link href="/jobs/alerts" className="text-[12px] font-semibold text-teal-deep underline">Create a job alert</Link>}
              />
            ) : null}
            {rows.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>

          {result && result.total > result.pageSize ? (
            <div className="mt-4 flex items-center justify-between gap-3">
              {result.page > 1 ? (
                <Link href={href(params, { page: String(result.page - 1) })} className="rounded-lg border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-ink">
                  Previous
                </Link>
              ) : <span />}
              <span className="text-[11px] text-slate-ink">
                Page {result.page} of {Math.max(1, Math.ceil(result.total / result.pageSize))}
              </span>
              {result.hasMore ? (
                <Link href={href(params, { page: String(result.page + 1) })} className="rounded-lg border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-ink">
                  Next
                </Link>
              ) : <span />}
            </div>
          ) : null}
        </div>

        {/* ----------------------------------------------------------- rail */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Profile strength" icon="chart" />
            <p className="mt-2 text-[24px] font-bold text-teal-deep">{resume?.completeness.percent ?? 0}%</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              {resume?.id
                ? "A fuller resume lifts your skills score."
                : "Create a resume to unlock applications and skills matching."}
            </p>
            <Link href="/resume" className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
              {resume?.id ? "Edit resume" : "Create resume"} <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>

          <Panel>
            <PanelHeader title="Skills to add" icon="target" />
            {missingSkills.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-slate-ink">No gaps in the roles shown.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {missingSkills.map((skill) => (
                  <Badge key={skill} tone="amber">{skill}</Badge>
                ))}
              </div>
            )}
            <p className="mt-2 text-[10.5px] text-muted">From roles you can see. Add them to your resume.</p>
          </Panel>

          <Panel>
            <PanelHeader title="Your preferences" icon="sliders" />
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
              {preferences && (preferences.locations.length > 0 || preferences.workModes.length > 0)
                ? [preferences.locations[0], preferences.workModes[0]?.toLowerCase()].filter(Boolean).join(" · ")
                : "No preferences set yet."}
            </p>
            <Link href="/jobs/preferences" className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
              Edit preferences <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.1em] text-teal uppercase">Tip</p>
            <p className="mt-2 text-[12px] leading-relaxed text-white/75">
              Apply early. Your placement cell sees applications in the order you send them.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}

function Field({
  label,
  name,
  defaultValue,
  options,
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  options: [string, string][];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-ink">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue ?? ""}
        className="h-9 w-full rounded-lg border border-line bg-white px-2 text-[12px] text-ink outline-none focus:border-teal"
      >
        <option value="">Any</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );
}
