import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { JobCard } from "@/components/app/job-card";
import { Icon } from "@/components/app/icons";
import { EmptyState, Panel } from "@/components/app/ui";
import { searchJobs } from "@/lib/student/job-search";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Saved jobs" };
export const dynamic = "force-dynamic";

export default async function SavedJobsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireStudent();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  let result = null;
  let error: string | null = null;
  if (userId !== "preview" && collegeId) {
    try {
      result = await searchJobs(userId, collegeId, {
        q,
        saved: true,
        includeClosed: true,
        sort: "recent",
      });
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Could not load saved jobs.";
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Saved jobs"
        description="Roles you kept for later. Closed roles stay here so you know what ended."
        initials={viewer.initials}
        actions={
          <Link href="/jobs" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink hover:bg-mist">
            <Icon name="search" className="h-3.5 w-3.5" /> Find jobs
          </Link>
        }
      />

      <Panel className="mt-6">
        <form action="/jobs/saved" method="get" className="flex gap-2">
          <input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search your saved roles"
            className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2.5 text-[12.5px]"
          />
          <button type="submit" className="h-9 rounded-lg bg-ink px-4 text-[12px] font-semibold text-white">
            Search
          </button>
        </form>
      </Panel>

      {error ? (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">{error}</div>
      ) : null}

      <p className="mt-4 text-[12px] text-slate-ink">
        {result?.total ?? 0} saved role{(result?.total ?? 0) === 1 ? "" : "s"}
      </p>

      <div className="mt-3 space-y-3">
        {!error && (result?.rows.length ?? 0) === 0 ? (
          <EmptyState
            icon="star"
            title="No saved jobs"
            description="Use the save button on any role to keep it here."
            action={<Link href="/jobs" className="text-[12px] font-semibold text-teal-deep underline">Browse jobs</Link>}
          />
        ) : null}
        {(result?.rows ?? []).map((job) => (
          <JobCard key={job.id} job={job} />
        ))}
      </div>
    </>
  );
}
