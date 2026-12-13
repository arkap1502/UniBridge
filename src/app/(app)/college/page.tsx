import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { DepartmentScoreChart } from "@/components/app/charts";
import { Icon, type IconName } from "@/components/app/icons";
import { ActionLink, Badge, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import { collegeActivity, collegePulse, recentVerifications } from "@/lib/app-data";
import { ACADEMIC_ROLES, PLACEMENT_ROLES } from "@/lib/college/roles";
import { getPlacementBoard } from "@/lib/college/placements";
import { collegeStats, departmentScores } from "@/lib/deck-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "College overview" };
export const dynamic = "force-dynamic";

const statIcons: IconName[] = ["users", "trending", "briefcase", "award"];
const statTones: Array<"teal" | "amber" | "blue" | "ink"> = ["teal", "blue", "amber", "teal"];
const statHints = [
  "of 2,620 enrolled",
  "up 4 points vs last week",
  "3 close this month",
  "13% of eligible students",
];

const activityTone = {
  teal: "bg-teal-tint text-teal-deep",
  blue: "bg-[#dbeafe] text-[#1d4ed8]",
  amber: "bg-amber-tint text-[#b45309]",
} as const;

export default async function CollegeOverviewPage() {
  const viewer = await requireStaff();
  const role = viewer.context.user.role;
  // The overview is shared by every staff role, but the placement pipeline and
  // the verification queue are not: only load them for the roles that own them,
  // so a librarian's page cannot show application counts.
  const canPlacement = (PLACEMENT_ROLES as readonly string[]).includes(role);
  const canAcademic = (ACADEMIC_ROLES as readonly string[]).includes(role);
  const board = canPlacement ? await getPlacementBoard(viewer.context.college?.id ?? "") : null;
  const liveDrives = (board?.drives ?? [])
    .filter(
      (drive) => drive.isOpen && (drive.daysLeft === null || drive.daysLeft >= 0),
    )
    .slice(0, 3);

  return (
    <>
      <PageHeader
        eyebrow={`${viewer.context.college?.name ?? "College"} · Autumn term`}
        title="College overview"
        description="Student activity, department performance and placement progress in one place."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            {canAcademic ? (
              <ActionLink href="/college/analytics" icon="chart">
                Full analytics
              </ActionLink>
            ) : null}
            {canPlacement ? (
              <ActionLink href="/college/placements" icon="plus" tone="primary">
                New drive
              </ActionLink>
            ) : null}
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {collegeStats.map((stat, index) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={
              index === 2 && board
                ? String(board.stats.openDrives)
                : index === 3 && board
                  ? String(board.stats.placed)
                  : stat.value
            }
            icon={statIcons[index] ?? "dot"}
            tone={statTones[index] ?? "teal"}
            hint={
              index === 2 && board
                ? `${board.counts.closed} closed`
                : index === 3 && board
                  ? "joined through the platform"
                  : statHints[index]
            }
          />
        ))}
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader
            title="Average score by department"
            description="Across all daily tests this month"
            icon="chart"
            action={<Badge tone="green">+5 overall</Badge>}
          />
          <div className="mt-4 h-[240px]">
            <DepartmentScoreChart data={departmentScores} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft pt-3 text-[11.5px] text-slate-ink">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-teal" /> Department average
            </span>
            <span>Highest: Nursing · 84%</span>
            <span>Lowest: MBA · 69%</span>
          </div>
        </Panel>

        <div className="space-y-4">
          {board ? (
          <Panel>
            <PanelHeader
              title="Placement drives"
              description={`${board.stats.applicationsThisWeek} applications this week`}
              icon="briefcase"
              action={<ActionLink href="/college/placements">Manage</ActionLink>}
            />
            {liveDrives.length === 0 ? (
              <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
                No open drives yet. Publish one from the placements page to start collecting
                applications.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {liveDrives.map((drive) => (
                  <li key={drive.id}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-[12.5px] font-semibold text-ink">
                        {drive.company}
                      </p>
                      <Badge
                        tone={
                          drive.daysLeft !== null && drive.daysLeft >= 0 && drive.daysLeft <= 7
                            ? "amber"
                            : "blue"
                        }
                      >
                        {drive.daysLeft !== null && drive.daysLeft >= 0 && drive.daysLeft <= 7
                          ? "Closing soon"
                          : `${drive.applications} applied`}
                      </Badge>
                    </div>
                    <Progress
                      value={
                        drive.applications === 0
                          ? 0
                          : (drive.shortlisted / drive.applications) * 100
                      }
                      height="h-1.5"
                      className="mt-1.5"
                      tone={
                        drive.daysLeft !== null && drive.daysLeft >= 0 && drive.daysLeft <= 7
                          ? "amber"
                          : "teal"
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          ) : null}

          <Panel className="bg-ink text-white">
            <div className="flex items-center justify-between">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
                This week
              </p>
              <Icon name="sparkles" className="h-4 w-4 text-teal" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {collegePulse.map((item) => (
                <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5">
                  <p className="tabular text-[19px] leading-none font-bold text-white">{item.value}</p>
                  <p className="mt-1 text-[10.5px] leading-tight text-white/50">
                    {item.label} · {item.hint}
                  </p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <SectionHeading title="Recent activity" description="Placement cell and student events" className="mb-3" />
          <ol className="space-y-3">
            {collegeActivity.map((item) => (
              <li key={item.what} className="flex gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${activityTone[item.tone]}`}
                >
                  <Icon name="dot" className="h-2.5 w-2.5" />
                </span>
                <div className="min-w-0 flex-1 border-b border-line-soft pb-2.5 last:border-0 last:pb-0">
                  <p className="text-[12px] leading-snug text-ink">
                    <span className="font-semibold">{item.who}</span> {item.what}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">{item.when}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        {canAcademic ? (
        <Panel>
          <PanelHeader
            title="Needs your attention"
            description="3 student verifications waiting"
            icon="alert"
            action={<ActionLink href="/college/verifications">Review</ActionLink>}
          />
          <ul className="mt-3 space-y-2">
            {recentVerifications.map((student) => (
              <li
                key={student.roll}
                className="flex items-center gap-2.5 rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[10.5px] font-bold text-ink ring-1 ring-line">
                  {student.name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-ink">{student.name}</p>
                  <p className="text-[10.5px] text-slate-ink">
                    {student.dept} · {student.roll}
                  </p>
                </div>
                <span className="whitespace-nowrap text-[10px] text-muted">{student.submitted}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              href="/college/students"
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[11.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="users" className="h-3.5 w-3.5" /> Students
            </Link>
            <Link
              href="/college/videos"
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-white text-[11.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="video" className="h-3.5 w-3.5" /> Videos
            </Link>
          </div>
        </Panel>
        ) : null}
      </section>
    </>
  );
}
