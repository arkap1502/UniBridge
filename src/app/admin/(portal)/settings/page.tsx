import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Panel, PanelHeader } from "@/components/app/ui";
import { SettingsForm } from "@/components/admin/admin-forms";
import { requireSuperAdminPage } from "@/lib/admin/page";
import { getPlatformSettings } from "@/lib/admin/settings";

export const metadata: Metadata = { title: "Configuration" };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireSuperAdminPage();
  const settings = await getPlatformSettings();

  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="Global configuration"
        description="Switches that apply to every college. A change needs a recent authenticator code."
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel>
          <PanelHeader title="Registration" description="Pause public sign-ups without a deployment." />
          <div className="mt-4">
            <SettingsForm
              collegeRegistrationOpen={settings.collegeRegistrationOpen}
              studentRegistrationOpen={settings.studentRegistrationOpen}
            />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Last change" />
          <dl className="mt-3 space-y-2 text-[12.5px]">
            <div className="flex justify-between gap-3">
              <dt className="text-slate-ink">When</dt>
              <dd className="text-ink">
                {settings.updatedAt ? new Date(settings.updatedAt).toLocaleString("en-GB") : "Never"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-slate-ink">By</dt>
              <dd className="max-w-[200px] truncate font-mono text-[11.5px] text-ink">
                {settings.updatedBy ?? "—"}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
            A missing setting falls back to its safe default: registration open. Every change is
            written to the audit log.
          </p>
        </Panel>
      </section>
    </>
  );
}
