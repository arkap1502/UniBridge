import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { JobPreferencesForm } from "@/components/app/job-preferences-form";
import { Panel } from "@/components/app/ui";
import { getJobPreferences } from "@/lib/student/job-alerts";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Job preferences" };
export const dynamic = "force-dynamic";

export default async function JobPreferencesPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const initial =
    userId === "preview"
      ? { domains: [], locations: [], workModes: [], employmentTypes: [], minMatch: null }
      : await getJobPreferences(userId).catch(() => ({
          domains: [],
          locations: [],
          workModes: [],
          employmentTypes: [],
          minMatch: null,
        }));

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Job preferences"
        description="Tell UniBridge where and how you want to work. Your first location and work mode feed the preferences part of your match score."
        initials={viewer.initials}
      />
      <Panel className="mt-6">
        <JobPreferencesForm initial={initial} />
      </Panel>
    </>
  );
}
