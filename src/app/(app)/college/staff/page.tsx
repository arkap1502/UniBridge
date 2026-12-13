import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, StatCard, StatusPill, Table } from "@/components/app/ui";
import { staffMembers } from "@/lib/app-data";
import { ADMIN_ROLES } from "@/lib/college/access";
import { requireCollegeRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Staff" };
export const dynamic = "force-dynamic";

const roleTone: Record<string, "teal" | "blue" | "amber" | "grey"> = {
  Placements: "teal",
  Academics: "blue",
  Library: "grey",
  Admin: "amber",
};

export default async function CollegeStaffPage() {
  const viewer = await requireCollegeRole(ADMIN_ROLES);

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Staff"
        description="Who can see student data, publish drives and run the library desk."
        initials={viewer.initials}
        actions={
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            <Icon name="plus" className="h-3.5 w-3.5" /> Invite staff
          </button>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Staff accounts" value="5" icon="idCard" hint="of 8 seats" />
        <StatCard label="Placement cell" value="2" icon="briefcase" tone="blue" hint="can publish drives" />
        <StatCard label="Pending invites" value="1" icon="mail" tone="amber" hint="sent 2 days ago" />
        <StatCard label="Last audit" value="12 Nov" icon="shield" tone="ink" hint="no issues found" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <Panel padded={false}>
          <div className="px-5 pt-4 pb-3">
            <SectionHeading
              title="Team"
              description="Each person signs in with their own Staff ID"
              className="mb-0"
            />
          </div>

          <Table
            caption="College staff"
            head={["Staff", "Role", "Last active", "Status", ""]}
            rows={staffMembers.map((member) => [
              <div key={member.staffId} className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">
                  {member.name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{member.name}</p>
                  <p className="text-[10.5px] text-slate-ink">
                    {member.staffId} · {member.designation}
                  </p>
                </div>
              </div>,
              <Badge key={`${member.staffId}-role`} tone={roleTone[member.role] ?? "grey"}>
                {member.role}
              </Badge>,
              <span key={`${member.staffId}-active`} className="text-[12px] text-slate-ink">
                {member.lastActive}
              </span>,
              <StatusPill key={`${member.staffId}-status`} status={member.status} />,
              <button
                key={`${member.staffId}-action`}
                type="button"
                className="rounded-lg px-2 py-1 text-[11.5px] font-semibold text-slate-ink transition hover:bg-mist hover:text-ink"
              >
                Manage
              </button>,
            ])}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-5 py-3">
            <p className="text-[11.5px] text-slate-ink">5 of 8 seats used</p>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="download" className="h-3 w-3" /> Access log
            </button>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Roles" description="What each role can do" icon="shield" />
            <ul className="mt-3 space-y-2">
              {[
                { role: "College admin", access: "Everything, including staff and billing" },
                { role: "Placement officer", access: "Drives, students, resumes, analytics" },
                { role: "Faculty", access: "Their department's students and scores" },
                { role: "Librarian", access: "Catalogue, issues and overdue lists" },
              ].map((row) => (
                <li key={row.role} className="rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5">
                  <p className="text-[11.5px] font-semibold text-ink">{row.role}</p>
                  <p className="mt-0.5 text-[11px] text-slate-ink">{row.access}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Invite someone" icon="mail" />
            <div className="mt-3 space-y-2.5">
              <div>
                <label htmlFor="staff-email" className="text-[11px] font-semibold text-ink">
                  Work email
                </label>
                <input
                  id="staff-email"
                  type="email"
                  placeholder="name@cit.edu.in"
                  className="mt-1 h-9 w-full rounded-lg border border-line px-3 text-[12.5px] outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15"
                />
              </div>
              <div>
                <label htmlFor="staff-role" className="text-[11px] font-semibold text-ink">
                  Role
                </label>
                <div className="mt-1">
                  <div className="flex h-9 items-center justify-between rounded-lg border border-line px-3 text-[12.5px] text-slate-ink">
                    Placement officer
                    <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-90 text-muted" />
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-ink text-[12px] font-semibold text-white transition hover:bg-ink-soft"
              >
                <Icon name="mail" className="h-3.5 w-3.5" /> Send invite
              </button>
              <p className="text-[10.5px] leading-relaxed text-muted">
                Invites expire after 48 hours. Staff never share logins with students.
              </p>
            </div>
          </Panel>
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <Panel className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-tint text-teal-deep">
            <Icon name="lock" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12px] font-semibold text-ink">Least privilege by default</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">
              New staff see only their own department until an admin widens access.
            </p>
          </div>
        </Panel>
        <Panel className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-tint text-[#b45309]">
            <Icon name="clock" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12px] font-semibold text-ink">Quarterly access review</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-ink">
              Next review is due in February. Remove staff who have left the college.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}
