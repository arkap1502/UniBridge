import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, Panel, PanelHeader, StatCard } from "@/components/app/ui";
import { requireSuperAdminPage } from "@/lib/admin/page";
import { getSystemHealth } from "@/lib/admin/health";

export const metadata: Metadata = { title: "System health" };
export const dynamic = "force-dynamic";

const toneFor = (status: "ok" | "warn" | "down") =>
  status === "ok" ? "green" : status === "warn" ? "amber" : "red";

export default async function AdminHealthPage() {
  await requireSuperAdminPage();
  const health = await getSystemHealth();

  return (
    <>
      <PageHeader
        eyebrow="Platform"
        title="System health"
        description={`Checked live at ${new Date(health.checkedAt).toLocaleTimeString("en-GB")}. Reload to check again.`}
      />

      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Accounts" value={String(health.figures.users)} tone="teal" />
        <StatCard label="Colleges" value={String(health.figures.colleges)} tone="blue" />
        <StatCard label="Live sessions" value={String(health.figures.sessions)} tone="ink" />
        <StatCard label="Audit entries" value={String(health.figures.auditRows)} tone="teal" />
        <StatCard label="Open invites" value={String(health.figures.openInvites)} tone="amber" />
      </section>

      <section className="mt-6 grid gap-3 lg:grid-cols-2">
        {health.items.map((item) => (
          <Panel key={item.key}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase">
                  {item.label}
                </p>
                <p className="mt-1 text-[15px] font-bold text-ink">{item.value}</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">{item.hint}</p>
              </div>
              <Badge tone={toneFor(item.status)}>{item.status.toUpperCase()}</Badge>
            </div>
          </Panel>
        ))}
      </section>

      <section className="mt-4">
        <Panel>
          <PanelHeader
            title="What this page does not show"
            description="No fake metric is ever produced. A missing value means the check itself failed."
          />
        </Panel>
      </section>
    </>
  );
}
