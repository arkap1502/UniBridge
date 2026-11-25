import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, StatCard, StatusText } from "@/components/app/ui";
import { applicationStats, applications } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "My applications" };
export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const viewer = await getViewer();

  return (
    <>
      <PageHeader title="My applications" initials={viewer.initials} />

      <section className="mt-[30px] grid grid-cols-1 gap-[25.6px] sm:grid-cols-2 xl:grid-cols-4">
        {applicationStats.map((stat) => (
          <StatCard key={stat.label} value={stat.value} label={stat.label} />
        ))}
      </section>

      <section className="mt-[25.6px] overflow-hidden rounded-[16px] border border-[#94A3B8]/50 bg-white">
        <table className="w-full table-fixed border-collapse text-center text-[14.7px]">
          <colgroup>
            <col className="w-[32.4%]" />
            <col className="w-[25.7%]" />
            <col className="w-[16.2%]" />
            <col className="w-[25.7%]" />
          </colgroup>
          <thead>
            <tr className="bg-ink text-white">
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Job
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Company
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Applied
              </th>
              <th scope="col" className="px-[9px] py-[11px] font-bold">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {applications.map((application) => (
              <tr key={application.job} className="text-ink">
                <td className="px-[9px] py-[9px]">{application.job}</td>
                <td className="px-[9px] py-[9px]">{application.company}</td>
                <td className="px-[9px] py-[9px]">{application.applied}</td>
                <td className="px-[9px] py-[9px]">
                  <StatusText status={application.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-[25.6px] flex flex-wrap items-center justify-between gap-[16px] rounded-[16px] border border-[#94A3B8]/50 bg-white px-[24px] py-[16px]">
        <p className="text-[16px] font-bold text-ink">
          Next: interview with Nova Analytics, Friday 10:30
        </p>
        <Badge tone="blue" className="w-[128px]">
          Prepare
        </Badge>
      </section>
    </>
  );
}
