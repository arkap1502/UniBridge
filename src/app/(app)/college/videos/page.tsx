import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { UploadVideoForm, VideoCardActions } from "@/components/app/college-videos";
import { Icon } from "@/components/app/icons";
import { Badge, EmptyState, Panel, PanelHeader, StatCard } from "@/components/app/ui";
import { ACADEMIC_ROLES } from "@/lib/college/access";
import { listCollegeVideos } from "@/lib/college/videos";
import { requireStaff } from "@/lib/viewer";

export const metadata: Metadata = { title: "Videos" };
export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

const thumbTone = [
  "from-teal/35 via-teal-tint to-white",
  "from-[#3b82f6]/25 via-[#dbeafe] to-white",
  "from-amber/35 via-amber-tint to-white",
] as const;

function videosHref(params: { course?: string; state?: string }): string {
  const search = new URLSearchParams();
  if (params.course) search.set("course", params.course);
  if (params.state) search.set("state", params.state);
  const query = search.toString();
  return query ? `/college/videos?${query}` : "/college/videos";
}

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return "—";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
    : `${minutes}:${String(rest).padStart(2, "0")}`;
}

export default async function CollegeVideosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const viewer = await requireStaff();
  const raw = await searchParams;
  const course = typeof raw.course === "string" ? raw.course : undefined;
  const state = raw.state === "published" || raw.state === "processing" ? raw.state : undefined;

  const library = await listCollegeVideos(viewer.context.college?.id ?? "");
  const canManage = (ACADEMIC_ROLES as readonly string[]).includes(viewer.context.user.role);

  const rows = library.rows.filter((video) => {
    if (course && video.courseId !== course) return false;
    if (state === "published" && video.scanStatus !== "CLEAN") return false;
    if (state === "processing" && video.scanStatus === "CLEAN") return false;
    return true;
  });
  const filtered = Boolean(course || state);
  const mostWatched = [...library.rows].sort((a, b) => b.views - a.views)[0];

  return (
    <>
      <PageHeader
        eyebrow="Institution"
        title="Videos"
        description="Recorded lessons and briefings your students can watch between practice sets."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="grey">{library.stats.total} videos</Badge>
            <a
              href="#upload-video"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
            >
              <Icon name="upload" className="h-3.5 w-3.5" /> Upload video
            </a>
          </div>
        }
      />

      <section className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Published"
          value={String(library.stats.ready)}
          icon="video"
          hint={library.stats.scanning > 0 ? `${library.stats.scanning} processing` : "all ready"}
        />
        <StatCard
          label="Total viewers"
          value={String(library.stats.totalViews)}
          icon="play"
          tone="blue"
          hint="students with watch history"
        />
        <StatCard
          label="Courses"
          value={String(library.courses.length)}
          icon="bookOpen"
          tone="amber"
          hint="with at least one video"
        />
        <StatCard
          label="Processing"
          value={String(library.stats.scanning)}
          icon="clock"
          tone="ink"
          hint="scanning before release"
        />
      </section>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={videosHref({ state })}
            aria-current={!course ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              !course ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-ink"
            }`}
          >
            All videos
            <span
              className={`rounded-full px-1.5 text-[10.5px] ${
                !course ? "bg-white/15 text-white" : "bg-mist text-slate-ink"
              }`}
            >
              {library.stats.total}
            </span>
          </Link>
          <Link
            href={videosHref({ course, state: "published" })}
            aria-current={state === "published" ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              state === "published" ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-ink"
            }`}
          >
            Published
            <span
              className={`rounded-full px-1.5 text-[10.5px] ${
                state === "published" ? "bg-white/15 text-white" : "bg-mist text-slate-ink"
              }`}
            >
              {library.stats.ready}
            </span>
          </Link>
          <Link
            href={videosHref({ course, state: "processing" })}
            aria-current={state === "processing" ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              state === "processing" ? "border-ink bg-ink text-white" : "border-line bg-white text-slate-ink"
            }`}
          >
            Processing
            <span
              className={`rounded-full px-1.5 text-[10.5px] ${
                state === "processing" ? "bg-white/15 text-white" : "bg-mist text-slate-ink"
              }`}
            >
              {library.stats.scanning}
            </span>
          </Link>
        </div>
        <span className="text-[11.5px] text-slate-ink">
          {filtered ? `${rows.length} matching` : "Sorted by course and lesson order"}
        </span>
      </section>

      <section className="mt-3 flex flex-wrap items-center gap-2">
        {library.courses.map((item) => {
          const active = course === item.id;
          return (
            <Link
              key={item.id}
              href={videosHref({ course: active ? undefined : item.id, state })}
              aria-current={active ? "page" : undefined}
              className={`rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition ${
                active ? "bg-teal-tint text-teal-deep" : "text-slate-ink hover:bg-mist hover:text-ink"
              }`}
            >
              {item.title} · {item.videos}
            </Link>
          );
        })}
        {filtered ? (
          <Link
            href="/college/videos"
            className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-ink hover:text-ink"
          >
            <Icon name="x" className="h-3 w-3" /> Clear filters
          </Link>
        ) : null}
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        <div>
          {rows.length === 0 ? (
            <EmptyState
              icon="video"
              title={filtered ? "No videos match those filters" : "No videos yet"}
              description={
                filtered
                  ? "Try another course or clear the status filter."
                  : "Add your first lesson with the form on the right and it will appear here once scanned."
              }
              action={
                filtered ? (
                  <Link
                    href="/college/videos"
                    className="inline-flex h-9 items-center rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                  >
                    Clear filters
                  </Link>
                ) : (
                  <a
                    href="#upload-video"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                  >
                    <Icon name="upload" className="h-3.5 w-3.5" /> Upload video
                  </a>
                )
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {rows.map((video, index) => (
                <article
                  key={video.id}
                  className="app-card-interactive flex flex-col overflow-hidden"
                >
                  <div
                    className={`relative flex h-[124px] items-center justify-center bg-gradient-to-br ${thumbTone[index % thumbTone.length]}`}
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/85 text-ink shadow-sm">
                      <Icon name="play" className="ml-0.5 h-4 w-4" />
                    </span>
                    <span className="absolute right-2.5 bottom-2.5 rounded-md bg-ink/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {formatDuration(video.durationSec)}
                    </span>
                    <span className="absolute top-2.5 left-2.5">
                      <Badge tone={video.scanStatus === "CLEAN" ? "green" : "grey"}>
                        {video.scanStatus === "CLEAN" ? "Published" : "Processing"}
                      </Badge>
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-3.5">
                    <h3 className="text-[13px] leading-snug font-semibold text-ink">{video.title}</h3>
                    <p className="mt-0.5 text-[11px] text-slate-ink">
                      {video.courseTitle}
                      {video.tag ? ` · ${video.tag}` : ""}
                      {video.level ? ` · ${video.level}` : ""}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2.5">
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-muted">
                        <Icon name="play" className="h-3 w-3" />{" "}
                        {video.views === 1 ? "1 viewer" : `${video.views} viewers`}
                      </span>
                      <VideoCardActions
                        videoId={video.id}
                        title={video.title}
                        durationSec={video.durationSec}
                        canManage={canManage}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div id="upload-video" className="scroll-mt-24">
          <Panel>
            <PanelHeader title="Upload a video" description="Add a lesson to a course" icon="upload" />
            {canManage ? (
              <UploadVideoForm
                courses={library.courses.map((item) => ({ id: item.id, title: item.title }))}
              />
            ) : (
              <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
                Your role can review the library but not upload. Ask an academic or placement
                colleague to add lessons.
              </p>
            )}
          </Panel>
          </div>

          {mostWatched && mostWatched.views > 0 ? (
            <Panel className="bg-ink text-white">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal uppercase">
                Most watched
              </p>
              <p className="mt-1.5 text-[13px] font-semibold">{mostWatched.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-white/55">
                {mostWatched.views === 1 ? "1 student has" : `${mostWatched.views} students have`} started
                this lesson in {mostWatched.courseTitle}.
              </p>
              <Link
                href={videosHref({ course: mostWatched.courseId })}
                className="mt-3 inline-flex h-8 items-center gap-1 rounded-lg bg-teal px-2.5 text-[11px] font-semibold text-white"
              >
                Open course <Icon name="arrowRight" className="h-3 w-3" />
              </Link>
            </Panel>
          ) : (
            <Panel>
              <SectionHeading title="Most watched" className="mb-2" />
              <p className="text-[11.5px] leading-relaxed text-slate-ink">
                No watch history yet. Viewers appear here once students open a published lesson.
              </p>
            </Panel>
          )}

          <Panel>
            <PanelHeader title="Courses" description="Lessons grouped by track" icon="layers" />
            {library.courses.length === 0 ? (
              <p className="mt-3 text-[11.5px] text-slate-ink">No courses yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {library.courses.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={videosHref({ course: item.id, state })}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line-soft px-3 py-2 text-[11.5px] transition hover:bg-mist"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink">{item.title}</span>
                        <span className="text-[10.5px] text-slate-ink">
                          {item.department ?? "No department"}
                        </span>
                      </span>
                      <Badge tone="grey">{item.videos}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </section>
    </>
  );
}
