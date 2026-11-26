import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Table } from "@/components/app/ui";
import { privacyControls, privacySessions } from "@/lib/app-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Privacy" };
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const viewer = await requireStudent();

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Privacy & data"
        description="You decide what employers and your placement cell can see. Nothing is shared while you are still studying."
        initials={viewer.initials}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="What you share"
              description="Changes apply immediately to future views"
              icon="sliders"
            />
            <ul className="mt-3 divide-y divide-line-soft">
              {privacyControls.map((control) => (
                <li key={control.title} className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-ink">{control.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-ink">{control.body}</p>
                  </div>
                  <span
                    role="switch"
                    aria-checked={control.enabled}
                    aria-label={control.title}
                    className={
                      control.enabled
                        ? "relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-teal"
                        : "relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-line"
                    }
                  >
                    <span
                      className={
                        control.enabled
                          ? "ml-auto mr-0.5 h-4 w-4 rounded-full bg-white shadow"
                          : "ml-0.5 h-4 w-4 rounded-full bg-white shadow"
                      }
                    />
                  </span>
                </li>
              ))}
            </ul>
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
              <Table
                caption="Active sessions"
                head={["Device", "Location", "Last active", ""]}
                rows={privacySessions.map((session) => [
                  <div key={session.device} className="flex items-center gap-2">
                    <Icon name="lock" className="h-3.5 w-3.5 text-muted" />
                    <span className="text-[12.5px] font-medium text-ink">{session.device}</span>
                    {session.current ? <Badge tone="teal">This device</Badge> : null}
                  </div>,
                  <span key={`${session.device}-loc`} className="text-[12px] text-slate-ink">
                    {session.location}
                  </span>,
                  <span key={`${session.device}-time`} className="text-[12px] text-slate-ink">
                    {session.lastActive}
                  </span>,
                  session.current ? (
                    <span key={`${session.device}-action`} className="text-[11.5px] text-muted">
                      Current
                    </span>
                  ) : (
                    <button
                      key={`${session.device}-action`}
                      type="button"
                      className="rounded-lg border border-line px-2 py-1 text-[11px] font-semibold text-ink transition hover:border-danger/40 hover:text-danger"
                    >
                      Sign out
                    </button>
                  ),
                ])}
              />
            </div>
            <div className="border-t border-line-soft px-5 py-3">
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
                <Icon name="shield" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                Sessions expire after 30 minutes of inactivity. Passwords are hashed with Argon2id.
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
              active. You can export or delete everything at any time.
            </p>
            <dl className="mt-4 space-y-2 border-t border-white/10 pt-3">
              {[
                { label: "Student ID", value: viewer.context.student?.rollNumber ?? "—" },
                { label: "College", value: viewer.context.college?.code ?? "—" },
                { label: "Data since", value: "Jul 2026" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <dt className="text-[11px] text-white/45">{row.label}</dt>
                  <dd className="text-[11.5px] font-semibold text-white">{row.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
              >
                <Icon name="download" className="h-3.5 w-3.5" /> Export my data
              </button>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 px-3 text-[12px] font-semibold text-white/80 transition hover:bg-white/10"
              >
                Delete account
              </button>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Who can see what" icon="users" />
            <ul className="mt-3 space-y-2.5">
              {[
                { who: "Your college", what: "Enrolment, scores, applications" },
                { who: "Matched employers", what: "Resume, skills, scores you allow" },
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
              Write to the placement cell at{" "}
              <span className="font-semibold text-teal-deep">placement@cit.edu.in</span> for anything
              about your record.
            </p>
          </section>
        </div>
      </section>
    </>
  );
}
