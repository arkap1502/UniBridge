import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { ProgressRing } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { Badge, FilterPills, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { jobFilters } from "@/lib/app-data";
import { jobDetail, jobs, matchProfile } from "@/lib/deck-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Jobs for you" };
export const dynamic = "force-dynamic";

const badgeTone = { green: "green", blue: "blue", amber: "amber", grey: "grey" } as const;

export default async function JobsPage() {
  const viewer = await requireStudent();

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Jobs for you"
        description="Ranked by your domain, scores and practice streak — the same signals your placement cell sees."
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
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[13.5px] font-bold text-ink">Match profile</h2>
                <p className="mt-0.5 text-[11.5px] text-slate-ink">What employers see</p>
              </div>
              <ProgressRing value={82} size={58} stroke={6} label="Match profile strength" />
            </div>

            <dl className="mt-3 space-y-2.5">
              {matchProfile.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-2 border-b border-line-soft pb-2 last:border-0 last:pb-0">
                  <dt className="text-[11.5px] text-slate-ink">{row.label}</dt>
                  <dd className="text-right text-[12px] font-semibold text-ink">{row.value}</dd>
                </div>
              ))}
            </dl>

            <Link
              href="/resume"
              className="mt-4 flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[12px] font-semibold text-ink transition hover:border-teal/50 hover:text-teal-deep"
            >
              Improve my match
            </Link>
          </Panel>

          <Panel>
            <PanelHeader title="Sort by" icon="sliders" />
            <div className="mt-3 space-y-1.5">
              {["Best match", "Newest", "Closest to campus"].map((option, index) => (
                <span
                  key={option}
                  className={
                    index === 0
                      ? "flex h-9 items-center justify-between rounded-lg bg-teal-tint px-3 text-[12px] font-semibold text-teal-deep"
                      : "flex h-9 items-center justify-between rounded-lg px-3 text-[12px] font-medium text-slate-ink hover:bg-mist"
                  }
                >
                  {option}
                  {index === 0 ? <Icon name="check" className="h-3.5 w-3.5" /> : null}
                </span>
              ))}
            </div>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[11px] font-semibold tracking-[0.1em] text-teal uppercase">
              Tip
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-white/70">
              Finishing the SQL track adds about 8 points to your match score for analyst roles.
            </p>
            <Link
              href="/learn"
              className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-teal"
            >
              Open the track <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterPills items={jobFilters} active="All roles" />
            <span className="text-[11.5px] text-slate-ink">5 roles · updated today</span>
          </div>

          <div className="mt-4 space-y-3">
            {jobs.map((job) => {
              const hasDetail = job.id === jobDetail.id;

              return (
                <article key={job.id} className="app-card-interactive p-4 sm:p-5">
                  <div className="flex flex-wrap gap-4">
                    <span
                      aria-hidden="true"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[18px] font-bold text-white"
                      style={{ backgroundColor: job.logoColor }}
                    >
                      {job.logo}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] leading-tight font-bold text-ink">
                          {hasDetail ? (
                            <Link href={`/jobs/${job.id}`} className="hover:text-teal-deep">
                              {job.title}
                            </Link>
                          ) : (
                            job.title
                          )}
                        </h3>
                        {job.match === "92%" ? <Badge tone="teal">Top match</Badge> : null}
                      </div>
                      <p className="mt-1 text-[12px] text-slate-ink">{job.meta}</p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {job.badges.map((badge) => (
                          <Badge key={badge.label} tone={badgeTone[badge.tone]}>
                            {badge.label}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex w-full items-center justify-between gap-3 border-t border-line-soft pt-3 sm:w-[132px] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                      <div className="text-left sm:text-right">
                        <p className="tabular text-[24px] leading-none font-bold text-teal-deep">
                          {job.match}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-ink">match</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          aria-label={`Save ${job.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-slate-ink transition hover:border-teal/50 hover:text-teal-deep"
                        >
                          <Icon name="star" className="h-4 w-4" />
                        </button>
                        <Link
                          href={hasDetail ? `/jobs/${job.id}` : "/applications"}
                          className="inline-flex h-9 items-center justify-center rounded-lg bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
                        >
                          {hasDetail ? "View" : "Apply"}
                        </Link>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center gap-2 border-t border-line-soft pt-2.5">
                    <Progress value={Number.parseInt(job.match, 10)} height="h-1.5" className="flex-1" />
                    <span className="text-[10.5px] font-medium text-muted">{job.match} fit</span>
                  </div>
                </article>
              );
            })}
          </div>

          <Panel className="mt-3 border-dashed bg-transparent shadow-none">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-teal-deep ring-1 ring-line">
                  <Icon name="bell" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[12.5px] font-semibold text-ink">New matches, every Monday</p>
                  <p className="text-[11.5px] text-slate-ink">Your placement cell publishes drives weekly.</p>
                </div>
              </div>
              <button
                type="button"
                className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-ink transition hover:bg-mist"
              >
                Turn on alerts
              </button>
            </div>
          </Panel>
        </div>
      </section>
    </>
  );
}
