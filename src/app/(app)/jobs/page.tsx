import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, FauxSelect, Panel } from "@/components/app/ui";
import { jobDetail, jobs, matchProfile } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Jobs for you" };
export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const viewer = await getViewer();

  return (
    <>
      <PageHeader title="Jobs for you" initials={viewer.initials} />

      <section className="mt-[30px] grid grid-cols-1 gap-[25.6px] lg:grid-cols-[282px_1fr]">
        <Panel className="h-fit px-[19px] py-[13px]">
          <h2 className="text-[16px] font-bold text-ink">Your match profile</h2>

          <dl className="mt-[22px] space-y-[20px]">
            {matchProfile.map((row) => (
              <div key={row.label}>
                <dt className="text-[13.3px] text-slate-ink">{row.label}</dt>
                <dd className="mt-[6px] text-[16px] font-bold text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-[26px] text-[13.3px] font-bold text-ink">Sort by</p>
          <div className="mt-[10px]">
            <FauxSelect>Best match</FauxSelect>
          </div>
        </Panel>

        <div className="space-y-[25.6px]">
          {jobs.map((job) => {
            const hasDetail = job.id === jobDetail.id;

            return (
              <Panel key={job.id} className="p-[25.6px]">
                <div className="flex gap-[19px]">
                  <span
                    aria-hidden="true"
                    className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-[10px] text-[20px] font-bold text-white"
                    style={{ backgroundColor: job.logoColor }}
                  >
                    {job.logo}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-[17.3px] leading-tight font-bold text-ink">
                      {hasDetail ? (
                        <Link href={`/jobs/${job.id}`} className="hover:text-teal-deep">
                          {job.title}
                        </Link>
                      ) : (
                        job.title
                      )}
                    </h3>
                    <p className="mt-[6px] text-[13.3px] text-slate-ink">{job.meta}</p>

                    <div className="mt-[19px] flex flex-wrap gap-[13px]">
                      {job.badges.map((badge) => (
                        <Badge key={badge.label} tone={badge.tone} className="w-[141px]">
                          {badge.label}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex w-[122px] shrink-0 flex-col items-end">
                    <p className="text-[26.7px] leading-none font-bold text-teal-deep">
                      {job.match}
                    </p>
                    <p className="mt-[8px] text-[13.3px] text-slate-ink">match</p>
                    <Link
                      href="/applications"
                      className="mt-[16px] flex h-[46px] w-[122px] items-center justify-center rounded-[12px] bg-teal text-[14.7px] font-bold text-white"
                    >
                      Apply
                    </Link>
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      </section>
    </>
  );
}
