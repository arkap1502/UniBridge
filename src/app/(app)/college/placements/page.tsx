import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import {
  ExportPlacementsButton,
  NewDriveForm,
  PlacementDriveList,
} from "@/components/app/college-placements";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress, StatCard } from "@/components/app/ui";
import { EmployerVerificationList } from "@/components/app/employer-verification";
import { PLACEMENT_ROLES } from "@/lib/college/access";
import { getPlacementBoard, listEmployers } from "@/lib/college/placements";
import { placementQuerySchema, type PlacementQuery } from "@/lib/validation/college";
import { requireCollegeRole } from "@/lib/viewer";

export const metadata: Metadata = { title: "Placements" };
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function placementsHref(params: { q?: string; status?: string }): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  const query = search.toString();
  return query ? `/college/placements?${query}` : "/college/placements";
}

export default async function CollegePlacementsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const viewer = await requireCollegeRole(PLACEMENT_ROLES);
  const raw = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const parsed = placementQuerySchema.safeParse(flat);
  const filters: PlacementQuery = parsed.success ? parsed.data : {};

  const collegeId = viewer.context.college?.id ?? "";
  const [board, employers] = await Promise.all([
    getPlacementBoard(collegeId, filters),
    listEmployers(collegeId),
  ]);
  const canManage = (PLACEMENT_ROLES as readonly string[]).includes(viewer.context.user.role);
  const filtered = Boolean(filters.q || filters.status);

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Placements"
        description="Publish drives, review every applicant and move students from shortlist to placed."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <ExportPlacementsButton rows={board.drives} />
            <a
              href="#new-drive"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
            >
              <Icon name="plus" className="h-3.5 w-3.5" /> New drive
            </a>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Open drives"
          value={String(board.stats.openDrives)}
          icon="briefcase"
          hint={`${board.counts.closed} closed`}
        />
        <StatCard
          label="Applications"
          value={String(board.stats.applicationsThisWeek)}
          icon="clipboard"
          tone="blue"
          hint="this week"
        />
        <StatCard
          label="Shortlisted"
          value={String(board.stats.shortlisted)}
          icon="star"
          tone="amber"
          hint="awaiting interviews"
        />
        <StatCard
          label="Offers"
          value={String(board.stats.offers)}
          icon="award"
          tone="ink"
          hint="offered or joined"
        />
      </section>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <form
          action="/college/placements"
          method="get"
          className="flex w-full max-w-[420px] items-center gap-2"
        >
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <div className="relative flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              name="q"
              defaultValue={filters.q ?? ""}
              aria-label="Search drives"
              placeholder="Search company, role or domain"
              className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-[13px] outline-none transition placeholder:text-muted hover:border-[#cbd5e1] focus:border-teal focus:ring-4 focus:ring-teal/15"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-10 items-center rounded-xl bg-ink px-3.5 text-[12px] font-semibold text-white transition hover:bg-ink-soft"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "All drives", value: undefined, count: board.counts.total },
            { label: "Open", value: "OPEN", count: board.counts.open },
            { label: "Closed", value: "CLOSED", count: board.counts.closed },
          ].map((tab) => {
            const active = (filters.status ?? undefined) === tab.value;
            return (
              <Link
                key={tab.label}
                href={placementsHref({ q: filters.q, status: tab.value })}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
                  active ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-ink"
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 text-[10.5px] ${
                    active ? "bg-white/15 text-white" : "bg-mist text-slate-ink"
                  }`}
                >
                  {tab.count}
                </span>
              </Link>
            );
          })}
          {filtered ? (
            <Link
              href="/college/placements"
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-ink hover:text-ink"
            >
              <Icon name="x" className="h-3 w-3" /> Clear
            </Link>
          ) : null}
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Drives"
              description={
                filtered
                  ? "Matching your search and filters"
                  : "Live openings ordered by deadline, newest first when no deadline is set"
              }
              icon="briefcase"
              action={<Badge tone="teal">{board.drives.length} shown</Badge>}
            />
            <div className="mt-4">
              <PlacementDriveList rows={board.drives} canManage={canManage} />
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="This term's funnel"
              description="Every application across your drives"
              icon="layers"
            />
            <ul className="mt-3 space-y-2.5">
              {board.funnel.map((stage) => {
                const total = board.funnel[0]?.count ?? 0;
                const pct = total === 0 ? 0 : (stage.count / total) * 100;
                return (
                  <li key={stage.status}>
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-slate-ink">{stage.label}</span>
                      <span className="tabular font-semibold text-ink">{stage.count}</span>
                    </div>
                    <Progress
                      value={pct}
                      height="h-1.5"
                      className="mt-1"
                      tone={stage.status === "JOINED" ? "positive" : "teal"}
                    />
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>

        <div className="space-y-4">
          <div id="new-drive" className="scroll-mt-24">
            <Panel>
              <PanelHeader
                title="Publish a drive"
                description="Jobs and internships your students can apply to"
                icon="plus"
              />
              <NewDriveForm canManage={canManage} />
            </Panel>
          </div>

          <Panel>
            <SectionHeading title="What students see" className="mb-2" />
            <ul className="space-y-2 text-[11.5px] leading-relaxed text-slate-ink">
              <li className="flex gap-2">
                <Icon name="target" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-deep" />
                Open drives are ranked in &quot;Jobs for you&quot; by domain, skills, score and
                progress.
              </li>
              <li className="flex gap-2">
                <Icon name="star" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-deep" />
                Minimum score and graduation year decide who can apply.
              </li>
              <li className="flex gap-2">
                <Icon name="bell" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-deep" />
                Every status change here sends the student a notification.
              </li>
            </ul>
          </Panel>

          <Panel>
            <SectionHeading title="Employers" className="mb-2" />
            <EmployerVerificationList rows={employers} canManage={canManage} />
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
              Reminder
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-white/70">
              Publish drives at least 10 days before the deadline so students get two weekly match
              refreshes before it closes.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
