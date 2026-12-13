import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { JobAlertManager } from "@/components/app/job-alert-manager";
import { Panel } from "@/components/app/ui";
import { listJobAlerts, type JobAlertRow } from "@/lib/student/job-alerts";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Job alerts" };
export const dynamic = "force-dynamic";

export default async function JobAlertsPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  let alerts: JobAlertRow[] = [];
  let error: string | null = null;
  if (userId !== "preview" && collegeId) {
    try {
      alerts = await listJobAlerts(userId, collegeId);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Could not load alerts.";
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Job alerts"
        description="Save a search and see matching roles for your college. Email needs a configured mail provider and a schedule."
        initials={viewer.initials}
      />

      {error ? (
        <div className="mt-6 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">{error}</div>
      ) : null}

      <Panel className="mt-6">
        <JobAlertManager initial={alerts} />
      </Panel>
    </>
  );
}
