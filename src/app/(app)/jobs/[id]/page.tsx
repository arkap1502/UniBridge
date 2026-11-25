import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, FauxSelect, Panel } from "@/components/app/ui";
import { jobDetail } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Job details" };
export const dynamic = "force-dynamic";

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id !== jobDetail.id) notFound();

  const viewer = await getViewer();

  return (
    <>
      <PageHeader title="Job details" initials={viewer.initials} />

      <section className="mt-[30px] grid grid-cols-1 gap-[25.6px] lg:grid-cols-[589px_1fr]">
        <Panel className="p-[32px]">
          <h2 className="text-[24px] leading-tight font-bold text-ink">{jobDetail.title}</h2>
          <p className="mt-[10px] text-[14.7px] text-slate-ink">{jobDetail.meta}</p>

          <div className="mt-[24px] flex flex-wrap gap-[13px]">
            <Badge tone="blue">Internship</Badge>
            <Badge tone="grey">Hybrid</Badge>
          </div>

          <h3 className="mt-[32px] text-[16px] font-bold text-ink">About the role</h3>
          <p className="mt-[12px] text-[14.7px] leading-[1.6] text-slate-ink">{jobDetail.about}</p>

          <h3 className="mt-[32px] text-[16px] font-bold text-ink">Skills needed</h3>
          <div className="mt-[14px] flex flex-wrap gap-[13px]">
            {jobDetail.skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex h-[30.7px] w-[102px] items-center justify-center rounded-full bg-mist text-[13.3px] font-bold text-ink"
              >
                {skill}
              </span>
            ))}
          </div>
        </Panel>

        <div className="space-y-[25.6px]">
          <Panel className="p-[25.6px]">
            <h2 className="text-[16px] font-bold text-ink">Why you match</h2>

            <div className="mt-[26px] space-y-[22px]">
              {jobDetail.whyYouMatch.map((row) => (
                <div key={row.label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[13.3px] text-slate-ink">{row.label}</span>
                    <span className="text-[13.3px] font-bold text-ink">{row.value}</span>
                  </div>
                  <div className="mt-[9px] h-[15.3px] overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-teal"
                      style={{ width: row.value }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="p-[19px]">
            <p className="text-[13.3px] font-bold text-slate-ink">Resume to send</p>
            <div className="mt-[10px]">
              <FauxSelect>{jobDetail.resume}</FauxSelect>
            </div>

            <Link
              href="/applications"
              className="mt-[19px] flex h-[46px] w-full items-center justify-center rounded-[12px] bg-teal text-[14.7px] font-bold text-white"
            >
              Apply now
            </Link>

            <p className="mt-[16px] text-[13.3px] text-slate-ink">
              Your college placement cell is notified
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
