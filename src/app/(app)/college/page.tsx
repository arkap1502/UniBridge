import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { DepartmentScoreChart } from "@/components/app/charts";
import { Badge, Panel, StatCard } from "@/components/app/ui";
import { collegeStats, departmentScores, placementDrives } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "College overview" };
export const dynamic = "force-dynamic";

export default async function CollegeOverviewPage() {
  const viewer = await getViewer();
  // College screens are staff-only; students and other roles go to their dashboard.
  if (!viewer.isStaff) redirect("/dashboard");

  return (
    <>
      <PageHeader title="College overview" initials={viewer.initials} />

      <section className="mt-[30px] grid grid-cols-1 gap-[25.6px] sm:grid-cols-2 xl:grid-cols-4">
        {collegeStats.map((stat) => (
          <StatCard key={stat.label} value={stat.value} label={stat.label} />
        ))}
      </section>

      <section className="mt-[25.6px] grid grid-cols-1 gap-[25.6px] lg:grid-cols-[563px_1fr]">
        <Panel className="p-[25.6px]">
          <h2 className="text-[16px] font-bold text-ink">Average score by department</h2>
          <div className="mt-[15px] h-[250px]">
            <DepartmentScoreChart data={departmentScores} />
          </div>
        </Panel>

        <Panel className="p-[25.6px]">
          <h2 className="text-[16px] font-bold text-ink">Placement drives</h2>

          <ul className="mt-[26px] space-y-[26px]">
            {placementDrives.map((drive) => (
              <li key={drive.company}>
                <p className="text-[14.7px] font-bold text-ink">{drive.company}</p>
                <div className="mt-[10px]">
                  <Badge tone={drive.tone} className="w-[173px]">
                    {drive.note}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </section>
    </>
  );
}
