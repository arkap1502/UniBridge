import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { Badge, FilterPills, Panel, PanelHeader, StatCard, StatusPill } from "@/components/app/ui";
import { collegeVideos } from "@/lib/app-data";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Videos" };
export const dynamic = "force-dynamic";

const thumbTone = {
  teal: "from-teal/35 via-teal-tint to-white",
  blue: "from-[#3b82f6]/25 via-[#dbeafe] to-white",
  amber: "from-amber/35 via-amber-tint to-white",
} as const;

export default async function CollegeVideosPage() {
  const viewer = await requireStaff();

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Videos"
        description="Recorded lessons and briefings your students can watch between practice sets."
        initials={viewer.initials}
        actions={
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
          >
            <Icon name="upload" className="h-3.5 w-3.5" /> Upload video
          </button>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Published" value="5" icon="video" hint="1 draft" />
        <StatCard label="Total views" value="3,505" icon="play" tone="blue" trend={{ direction: "up", label: "+18%" }} hint="this month" />
        <StatCard label="Avg. watch time" value="6:12" icon="clock" tone="amber" hint="per student" />
        <StatCard label="Completion" value="64%" icon="checkCircle" tone="ink" hint="of started videos" />
      </section>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <FilterPills
          items={[
            { label: "All videos", count: 6 },
            { label: "Published", count: 5 },
            { label: "Drafts", count: 1 },
            { label: "Placements", count: 2 },
            { label: "Academics", count: 3 },
          ]}
          active="All videos"
        />
        <span className="text-[11.5px] text-slate-ink">Sorted by newest</span>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {collegeVideos.map((video) => (
            <article key={video.title} className="app-card-interactive flex flex-col overflow-hidden">
              <div className={`relative flex h-[124px] items-center justify-center bg-gradient-to-br ${thumbTone[video.tone]}`}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm">
                  <Icon name="play" className="ml-0.5 h-4 w-4" />
                </span>
                <span className="absolute right-2.5 bottom-2.5 rounded-md bg-ink/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {video.duration}
                </span>
                <span className="absolute top-2.5 left-2.5">
                  <StatusPill status={video.status} />
                </span>
              </div>
              <div className="flex flex-1 flex-col p-3.5">
                <h3 className="text-[13px] leading-snug font-semibold text-ink">{video.title}</h3>
                <p className="mt-0.5 text-[11px] text-slate-ink">{video.tutor}</p>
                <div className="mt-auto flex items-center justify-between pt-2.5">
                  <span className="inline-flex items-center gap-1 text-[10.5px] text-muted">
                    <Icon name="play" className="h-3 w-3" /> {video.views} views
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${video.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-slate-ink transition hover:bg-mist"
                    >
                      <Icon name="edit" className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${video.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-slate-ink transition hover:border-danger/40 hover:text-danger"
                    >
                      <Icon name="trash" className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Upload a video" description="MP4 or MOV up to 2 GB" icon="upload" />
            <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-mist/60 px-4 py-6 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-teal-deep ring-1 ring-line">
                <Icon name="upload" className="h-4 w-4" />
              </span>
              <p className="mt-2 text-[12px] font-semibold text-ink">Drop a file here</p>
              <p className="mt-0.5 text-[11px] text-slate-ink">or choose from your computer</p>
              <button
                type="button"
                className="mt-3 inline-flex h-8 items-center rounded-lg border border-line bg-white px-3 text-[11.5px] font-semibold text-ink hover:bg-mist"
              >
                Choose file
              </button>
            </div>
            <div className="mt-3 space-y-2">
              <p className="text-[11px] font-semibold text-ink">Visible to</p>
              <div className="flex flex-wrap gap-1.5">
                {["CSE", "ECE", "Nursing", "MBA"].map((dept) => (
                  <Badge key={dept} tone="grey">
                    {dept}
                  </Badge>
                ))}
              </div>
            </div>
          </Panel>

          <Panel className="bg-ink text-white">
            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
              Most watched
            </p>
            <p className="mt-1.5 text-[13px] font-semibold">Placement briefing — Acme Tech drive</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/55">
              1,204 views in 6 days. Students who watched it were twice as likely to complete the
              application.
            </p>
            <button
              type="button"
              className="mt-3 inline-flex h-8 items-center gap-1 rounded-lg bg-teal px-2.5 text-[11px] font-semibold text-white"
            >
              Share again <Icon name="arrowRight" className="h-3 w-3" />
            </button>
          </Panel>
        </div>
      </section>
    </>
  );
}
