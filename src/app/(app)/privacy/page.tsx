import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { PrivacyToggles, SessionRevokeButton } from "@/components/app/student-actions";
import { Badge, Panel, PanelHeader, Table } from "@/components/app/ui";
import { getPrivacy } from "@/lib/student/privacy";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Privacy" };
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;

  const privacy =
    userId !== "preview"
      ? await getPrivacy(userId, viewer.context.sessionId).catch(() => null)
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Privacy & data"
        description="You decide what employers and your placement cell can see."
        initials={viewer.initials}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="What you share"
              description="Changes save immediately and apply to future views"
              icon="sliders"
            />
            <div className="mt-3">
              {privacy ? (
                <PrivacyToggles initial={privacy.settings} />
              ) : (
                <p className="text-[11.5px] text-slate-ink">
                  Sign in as an approved student to manage these settings.
                </p>
              )}
            </div>
          </Panel>

          <Panel padded={false}>
            <div className="px-5 pt-4">
              <PanelHeader
                title="Signed-in devices"
                description="Sign out anything you do not recognise"
                icon="lock"
              />
            </div>
            <div className="mt-3">
              {privacy && privacy.sessions.length > 0 ? (
                <Table
                  caption="Active sessions"
                  head={["Device", "IP address", "Last active", ""]}
                  rows={privacy.sessions.map((session) => [
                    <div key={`${session.id}-device`} className="flex items-center gap-2">
                      <Icon name="lock" className="h-3.5 w-3.5 text-muted" />
                      <span className="text-[12.5px] font-medium text-ink">{session.device}</span>
                      {session.current ? <Badge tone="teal">This device</Badge> : null}
                    </div>,
                    <span key={`${session.id}-ip`} className="text-[12px] text-slate-ink">
                      {session.ip ?? "Unknown"}
                    </span>,
                    <span key={`${session.id}-seen`} className="text-[12px] text-slate-ink">
                      {session.lastActive}
                    </span>,
                    session.current ? (
                      <span key={`${session.id}-action`} className="text-[11.5px] text-muted">
                        Current
                      </span>
                    ) : (
                      <SessionRevokeButton key={`${session.id}-action`} sessionId={session.id} />
                    ),
                  ])}
                />
              ) : (
                <p className="px-5 pb-4 text-[11.5px] text-slate-ink">No active sessions found.</p>
              )}
            </div>
            <div className="border-t border-line-soft px-5 py-3">
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
                <Icon name="shield" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                Sessions are stored in PostgreSQL. Passwords are hashed with Argon2id and session
                cookies are HttpOnly.
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
              Your record
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-white/70">
              UniBridge keeps your enrolment, scores and applications while your college account is
              active.
            </p>
            <dl className="mt-4 space-y-2 border-t border-white/10 pt-3">
              {[
                { label: "Student ID", value: viewer.context.student?.rollNumber ?? "—" },
                { label: "College", value: viewer.context.college?.code ?? "—" },
                { label: "Email verified", value: viewer.context.user.emailVerifiedAt ? "Yes" : "No" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <dt className="text-[11px] text-white/45">{row.label}</dt>
                  <dd className="text-[11.5px] font-semibold text-white">{row.value}</dd>
                </div>
              ))}
            </dl>
            <a
              href="/api/v1/student/profile"
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-[12px] font-semibold text-white/80 transition hover:bg-white/10"
            >
              <Icon name="download" className="h-3.5 w-3.5" /> Export profile (JSON)
            </a>
          </Panel>

          <Panel>
            <PanelHeader title="Who can see what" icon="users" />
            <ul className="mt-3 space-y-2.5">
              {[
                { who: "Your college", what: "Enrolment, scores, applications" },
                { who: "Matched employers", what: "The resume snapshot you send with an application" },
                { who: "Other students", what: "Nothing — leaderboards show a pseudonym" },
              ].map((row) => (
                <li key={row.who} className="rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5">
                  <p className="text-[11.5px] font-semibold text-ink">{row.who}</p>
                  <p className="mt-0.5 text-[11px] text-slate-ink">{row.what}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <section>
            <SectionHeading title="Need help?" className="mb-2" />
            <p className="text-[11.5px] leading-relaxed text-slate-ink">
              Write to your college placement cell for anything about your record.
            </p>
          </section>
        </div>
      </section>
    </>
  );
}
