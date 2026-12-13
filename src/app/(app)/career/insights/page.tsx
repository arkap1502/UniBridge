import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { CareerTabs, Metric } from "@/components/app/career-tabs";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress, Table } from "@/components/app/ui";
import { DOMAIN_GROUPS } from "@/lib/career/catalogue";
import { getCareerInsights } from "@/lib/career/intelligence";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Career insights" };
export const dynamic = "force-dynamic";

export default async function CareerInsightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";
  const params = await searchParams;
  const domainParam = typeof params.domain === "string" ? params.domain : undefined;

  if (userId === "preview" || !collegeId) {
    return (
      <>
        <PageHeader eyebrow="Career" title="Career insights" initials={viewer.initials} />
        <CareerTabs active="/career/insights" />
        <Panel className="mt-5">
          <p className="text-[12.5px] text-slate-ink">Sign in to see role demand in your college.</p>
        </Panel>
      </>
    );
  }

  const insights = await getCareerInsights(userId, collegeId, domainParam);
  const totalOpen = insights.demand.reduce((sum, row) => sum + row.openRoles, 0);

  return (
    <>
      <PageHeader
        eyebrow="Career"
        title="Present and future opportunities"
        description="Two separate things: what your college is hiring for now, and what research says about skills in the next few years."
        initials={viewer.initials}
      />
      <CareerTabs active="/career/insights" />

      <section className="mt-4 flex flex-wrap gap-1.5">
        {DOMAIN_GROUPS.map((group) => (
          <Link
            key={group}
            href={`/career/insights?domain=${encodeURIComponent(group)}`}
            className={
              group === insights.domainGroup
                ? "rounded-full border border-ink bg-ink px-2.5 py-1 text-[11px] font-semibold text-white"
                : "rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-ink hover:border-teal/40"
            }
          >
            {group}
          </Link>
        ))}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Metric label="Domain" value={insights.domainGroup} hint="Roles below are from this family" />
        <Metric label="Open postings" value={String(totalOpen)} hint="Sum of matches for these roles" />
        <Metric label="Sources" value={String(insights.sources.length)} hint="Dated research reports" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Panel padded={false}>
            <div className="px-5 pt-5">
              <PanelHeader
                title="Present demand, measured"
                description="Open UniBridge roles that ask for at least two of the role's skills, or name it in the title"
                icon="briefcase"
              />
            </div>
            <div className="mt-3">
              <Table
                caption="Open roles per career role"
                head={["Role", "Open now", "New in 30 days", "Outlook", "Your readiness"]}
                rows={insights.demand.map((row) => [
                  <Link key={row.slug} href={`/career/roles/${row.slug}`} className="font-semibold text-ink hover:text-teal-deep">
                    {row.role}
                  </Link>,
                  <span key="open" className="tabular">{row.openRoles}</span>,
                  <span key="recent" className="tabular">{row.recentRoles}</span>,
                  <Badge key="outlook" tone={row.outlook.startsWith("Insufficient") ? "grey" : "teal"}>
                    {row.outlook}
                  </Badge>,
                  <span key="readiness" className="flex items-center gap-2">
                    <Progress value={row.readiness} height="h-1.5" className="w-16" />
                    <span className="tabular text-[11px]">{row.readiness}%</span>
                  </span>,
                ])}
              />
            </div>
            <p className="px-5 pb-5 text-[10.5px] leading-relaxed text-muted">
              A zero means no open posting matched in your college today. It does not mean the role
              is declining.
            </p>
          </Panel>

          <Panel>
            <PanelHeader title="Future outlook" description="Qualitative reading of the cited reports, never a made-up percentage" icon="trending" />
            <ul className="mt-3 space-y-2">
              {insights.demand.map((row) => (
                <li key={row.slug} className="rounded-xl border border-line-soft px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-ink">{row.role}</p>
                    <Badge tone={row.outlook.startsWith("Insufficient") ? "grey" : "teal"}>{row.outlook}</Badge>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
              Role-specific notes and the exact source are on each role page.
            </p>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Your strongest evidence" icon="star" />
            {insights.strengths.length === 0 ? (
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
                No demonstrated skills yet. Add a project or take a daily test.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {insights.strengths.slice(0, 6).map((row) => (
                  <li key={row.skill} className="flex items-start justify-between gap-2 text-[11.5px]">
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{row.skill}</span>
                      <span className="block text-[10.5px] text-slate-ink">
                        Asked for by {row.askedByRoles.length} role{row.askedByRoles.length === 1 ? "" : "s"}
                      </span>
                    </span>
                    <Badge tone={row.strength === "DEMONSTRATED" ? "green" : "teal"}>{row.strength.toLowerCase()}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Skills to add next" icon="target" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {insights.gaps.slice(0, 8).map((row) => (
                <Badge key={row.skill} tone="amber">{row.skill}</Badge>
              ))}
            </div>
            <Link href="/career/skills" className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-teal-deep">
              Full skill analysis <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
          </Panel>

          <Panel>
            <PanelHeader title="Sources" description="Stored with publisher, date and scope" icon="bookOpen" />
            <ul className="mt-2 space-y-2">
              {insights.sources.map((source) => (
                <li key={source.key} className="rounded-xl border border-line-soft px-2.5 py-2">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11.5px] font-semibold text-teal-deep hover:underline"
                  >
                    {source.name}
                  </a>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-ink">
                    {source.publisher}
                    {source.publishedAt ? ` · ${source.publishedAt}` : ""} · {source.scope}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{source.note}</p>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.1em] text-teal uppercase">Data freshness</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-white/70">{insights.freshness.window}</p>
            <p className="mt-1 text-[10.5px] text-white/45">
              Measured {new Date(insights.freshness.measuredAt).toLocaleString("en-GB")}. Research
              sources are static and dated, not a live feed.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
