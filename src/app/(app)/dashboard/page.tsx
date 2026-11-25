import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { ScoreTrendChart } from "@/components/app/charts";
import { Panel, StatCard } from "@/components/app/ui";
import { scoreTrend, studentStats } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const viewer = await getViewer();
  if (viewer.isStaff) redirect("/college");

  return (
    <>
      <PageHeader title={`${greeting()}, ${viewer.firstName}`} initials={viewer.initials} />

      <section className="mt-[30px] grid grid-cols-1 gap-[25.6px] sm:grid-cols-2 xl:grid-cols-4">
        {studentStats.map((stat) => (
          <StatCard key={stat.label} value={stat.value} label={stat.label} />
        ))}
      </section>

      <section className="mt-[25.6px] grid grid-cols-1 gap-[25.6px] lg:grid-cols-[563px_1fr]">
        <Panel className="p-[25.6px]">
          <h2 className="text-[16px] font-bold text-ink">Score trend, last 7 days</h2>
          <div className="mt-[15px] h-[250px]">
            <ScoreTrendChart data={scoreTrend} />
          </div>
        </Panel>

        <Panel className="p-[25.6px]">
          <h2 className="text-[16px] font-bold text-ink">Today&apos;s test</h2>
          <p className="mt-[10px] text-[14.7px] text-slate-ink">Information Technology</p>

          <div className="mt-[31px] h-[17.9px] overflow-hidden rounded-full bg-line">
            <div className="h-full w-[60%] rounded-full bg-teal" />
          </div>
          <p className="mt-[12px] text-[13.3px] text-slate-ink">6 of 10 answered</p>

          <button
            type="button"
            className="mt-[25px] flex h-[46px] w-full items-center justify-center rounded-[12px] bg-teal text-[14.7px] font-bold text-white"
          >
            Continue test
          </button>

          <p className="mt-[26px] text-[13.3px] text-slate-ink">Weak topic</p>
          <span className="mt-[10px] inline-flex h-[30.7px] w-[128px] items-center justify-center rounded-full bg-amber-tint text-[13.3px] font-bold text-[#B45309]">
            SQL joins
          </span>
        </Panel>
      </section>
    </>
  );
}
