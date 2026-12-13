import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { MfaPanel, PasswordForm, SignOutOthers } from "@/components/app/security-actions";
import { Panel, PanelHeader } from "@/components/app/ui";
import { prisma } from "@/lib/db";
import { getMfaStatus } from "@/lib/auth/mfa";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Security" };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const viewer = await getViewer();
  const userId = viewer.context.user.id;
  const live = userId !== "preview";

  const [status, otherSessions] = await Promise.all([
    live
      ? getMfaStatus(userId).catch(() => ({ enabled: false, required: false, recoveryCodesLeft: 0 }))
      : Promise.resolve({ enabled: false, required: false, recoveryCodesLeft: 0 }),
    live
      ? prisma.session.count({
          where: { userId, id: { not: viewer.context.sessionId }, expiresAt: { gt: new Date() } },
        })
      : Promise.resolve(0),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Security"
        description="Your password, second step and signed-in devices."
        initials={viewer.initials}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Two-step sign-in"
            description="A 6-digit code from an authenticator app"
            icon="shield"
          />
          <div className="mt-3">
            <MfaPanel
              enabled={status.enabled}
              required={status.required}
              recoveryCodesLeft={status.recoveryCodesLeft}
            />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Password" description="Changing it signs out other devices" icon="lock" />
          <div className="mt-3">
            <PasswordForm />
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Signed-in devices"
            description={
              otherSessions > 0
                ? `${otherSessions} other active session${otherSessions === 1 ? "" : "s"}`
                : "No other active sessions"
            }
            icon="users"
          />
          <div className="mt-3">
            <SignOutOthers />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="How we protect this account" icon="checkCircle" />
          <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-slate-ink">
            <li>Passwords are hashed with Argon2id and never stored in plain text.</li>
            <li>Sign-in is rate-limited by address and by account.</li>
            <li>Wrong passwords slow down; the right password always works.</li>
            <li>Session cookies are HttpOnly and expire after 30 minutes idle.</li>
          </ul>
        </Panel>
      </section>
    </>
  );
}
