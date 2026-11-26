import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { ProgressRing } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { Badge, FauxSelect, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { jobProcess, similarJobs } from "@/lib/app-data";
import { jobDetail } from "@/lib/deck-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Job details" };
export const dynamic = "force-dynamic";

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id !== jobDetail.id) notFound();

  const viewer = await requireStudent();

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
        <Link href="/jobs" className="font-medium hover:text-teal-deep">
          Jobs
        </Link>
        <Icon name="chevronRight" className="h-3 w-3 text-muted" />
        <span className="truncate text-ink">{jobDetail.title}</span>
      </nav>

      <PageHeader
        eyebrow="Internship · Acme Tech"
        title={jobDetail.title}
        description={`${jobDetail.meta} · Posted by your placement cell`}
        initials={viewer.initials}
        actions={
          <Link
            href="/applications"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-4 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            Apply now <Icon name="arrowRight" className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">Internship</Badge>
              <Badge tone="grey">Hybrid</Badge>
              <Badge tone="teal">Closes 29 Nov</Badge>
            </div>

            <h2 className="mt-4 text-[15px] font-bold text-ink">About the role</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-slate-ink">{jobDetail.about}</p>

            <h2 className="mt-5 text-[15px] font-bold text-ink">What you will do</h2>
            <ul className="mt-2 space-y-2">
              {[
                "Ship small web features with a senior engineer as your mentor.",
                "Write SQL against a production-shaped dataset and review queries.",
                "Join the weekly demo and present what you built.",
              ].map((point) => (
                <li key={point} className="flex items-start gap-2 text-[13px] text-slate-ink">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-teal-tint text-teal-deep">
                    <Icon name="check" className="h-2.5 w-2.5" strokeWidth={2.6} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>

            <h2 className="mt-5 text-[15px] font-bold text-ink">Skills needed</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {jobDetail.skills.map((skill) => (
                <Badge key={skill} tone="grey">
                  {skill}
                </Badge>
              ))}
              <Badge tone="grey">Communication</Badge>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Hiring process"
              description="Four steps, usually two weeks end to end"
              icon="layers"
            />
            <ol className="mt-4 space-y-4">
              {jobProcess.map((step, index) => (
                <li key={step.step} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={
                        step.state === "done"
                          ? "flex h-6 w-6 items-center justify-center rounded-full bg-teal text-white"
                          : step.state === "current"
                            ? "flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white ring-4 ring-teal/20"
                            : "flex h-6 w-6 items-center justify-center rounded-full border border-line bg-white text-[10px] font-bold text-muted"
                      }
                    >
                      {step.state === "done" ? (
                        <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    {index < jobProcess.length - 1 ? (
                      <span aria-hidden="true" className="mt-1 h-full w-px flex-1 bg-line" />
                    ) : null}
                  </div>
                  <div className="pb-1">
                    <p className="text-[12.5px] font-semibold text-ink">{step.step}</p>
                    <p className="mt-0.5 text-[11.5px] text-slate-ink">{step.detail}</p>
                    {step.state === "current" ? (
                      <Badge tone="teal" className="mt-1.5">
                        You are here
                      </Badge>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <div className="flex items-center gap-3">
              <ProgressRing value={92} size={84} stroke={8} caption="match" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink">Strong fit</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-ink">
                  Your domain and scores clear every requirement.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {jobDetail.whyYouMatch.map((row) => (
                <div key={row.label}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] text-slate-ink">{row.label}</span>
                    <span className="tabular text-[11.5px] font-semibold text-ink">{row.value}</span>
                  </div>
                  <Progress
                    value={Number.parseInt(row.value, 10)}
                    height="h-1.5"
                    className="mt-1.5"
                    tone={row.value === "82%" ? "amber" : "teal"}
                  />
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-line-soft pt-4">
              <p className="mb-1.5 text-[11.5px] font-semibold text-ink">Resume to send</p>
              <FauxSelect>{jobDetail.resume}</FauxSelect>
              <Link
                href="/applications"
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal text-[13px] font-semibold text-white transition hover:bg-teal-deep"
              >
                Apply now <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
              <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
                <Icon name="shield" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                Your college placement cell is notified when you apply.
              </p>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Similar roles" icon="briefcase" />
            <ul className="mt-3 space-y-2">
              {similarJobs.map((job) => (
                <li
                  key={job.title}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line-soft px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-ink">{job.title}</p>
                    <p className="text-[11px] text-slate-ink">{job.company}</p>
                  </div>
                  <Badge tone="teal">{job.match}</Badge>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </section>
    </>
  );
}
