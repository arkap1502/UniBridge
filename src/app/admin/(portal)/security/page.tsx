import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { Badge, Panel, PanelHeader } from "@/components/app/ui";
import { StepUpPanel } from "@/components/admin/admin-actions";
import { DevicesPanel } from "@/components/admin/admin-forms";
import { requireAdminPage } from "@/lib/admin/page";
import { RECENT_AUTH_MINUTES } from "@/lib/admin/access";
import { listAdminAudit } from "@/lib/admin/audit";
import { listTrustedDevices } from "@/lib/admin/devices";
import { getMfaStatus } from "@/lib/auth/mfa";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Security" };
export const dynamic = "force-dynamic";

export default async function AdminSecurityPage() {
  const session = await requireAdminPage();

  const [mfa, devices, otherSessions, failures] = await Promise.all([
    getMfaStatus(session.userId).catch(() => ({ enabled: false, required: false, recoveryCodesLeft: 0 })),
    listTrustedDevices(session.userId),
    prisma.session.count({
      where: { userId: session.userId, id: { not: session.sessionId }, expiresAt: { gt: new Date() } },
    }),
    listAdminAudit(session, { outcome: "FAILURE" }),
  ]);

  const validUntil = session.verifiedAt
    ? new Date(session.verifiedAt.getTime() + RECENT_AUTH_MINUTES * 60 * 1000).toISOString()
    : null;

  return (
    <>
      <PageHeader
        eyebrow="Trust"
        title="Admin security"
        description="Two-step sign-in, remembered browsers and the events that need a look."
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Two-step sign-in" description="Required for a super admin, and for a college admin when enforcement is on." />
          <div className="mt-3 space-y-2 text-[12.5px] text-slate-ink">
            <p>
              Status:{" "}
              <Badge tone={mfa.enabled ? "green" : "red"}>{mfa.enabled ? "On" : "Not set"}</Badge>
            </p>
            <p>Recovery codes left: {mfa.recoveryCodesLeft}</p>
            <p>
              Manage the authenticator on the{" "}
              <Link href="/security" className="font-semibold text-teal-deep hover:underline">
                account security page
              </Link>
              .
            </p>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Confirm identity" description="Needed for suspending accounts, changing roles and approving colleges." />
          <div className="mt-3">
            <StepUpPanel validUntil={validUntil} />
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Remembered browsers"
            description={`${otherSessions} other active session${otherSessions === 1 ? "" : "s"}.`}
          />
          <div className="mt-3">
            <DevicesPanel devices={devices} />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Recent failures" description="Sign-in failures and blocked attempts in your scope." />
          <ul className="mt-3 space-y-2.5">
            {failures.rows.slice(0, 8).map((row) => (
              <li key={row.id} className="border-l-2 border-danger/40 pl-3">
                <p className="text-[11.5px] font-semibold text-ink">{row.action}</p>
                <p className="text-[10.5px] text-slate-ink">
                  {row.actorEmail ?? "unauthenticated"} ·{" "}
                  {new Date(row.createdAt).toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </li>
            ))}
            {failures.rows.length === 0 ? (
              <li className="text-[12px] text-slate-ink">No failures recorded.</li>
            ) : null}
          </ul>
        </Panel>
      </section>

      <section className="mt-4">
        <Panel>
          <PanelHeader title="How this portal protects itself" />
          <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-slate-ink">
            <li>Passwords use Argon2id; no plain text or hash is ever sent to a browser.</li>
            <li>Sessions are server-side and the cookie is HttpOnly, SameSite=Lax and Secure in production.</li>
            <li>Every admin API checks the role and the college on the server, on every request.</li>
            <li>A remembered browser stores a token hash only; it can be forgotten here at any time.</li>
            <li>The audit log is append-only: the database refuses updates and deletes.</li>
          </ul>
        </Panel>
      </section>
    </>
  );
}
