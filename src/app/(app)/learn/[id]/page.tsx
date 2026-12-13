import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { VideoProgressButton } from "@/components/app/learn-actions";
import { ActionLink, Badge, EmptyState, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { getCourseForStudy } from "@/lib/student/learn";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Course" };
export const dynamic = "force-dynamic";

function minutes(seconds: number | null): string {
  if (!seconds) return "—";
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  if (userId === "preview" || !collegeId) {
    return (
      <Panel>
        <p className="text-[13px] font-semibold text-ink">Sign in to open a course</p>
      </Panel>
    );
  }

  let course;
  try {
    course = await getCourseForStudy(userId, collegeId, id);
  } catch {
    notFound();
  }

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11.5px] text-slate-ink">
        <Link href="/learn" className="font-medium hover:text-teal-deep">
          Learn
        </Link>
        <Icon name="chevronRight" className="h-3 w-3 text-muted" />
        <span className="truncate text-ink">{course.title}</span>
      </nav>

      <PageHeader
        eyebrow={course.department ?? "Course"}
        title={course.title}
        description={course.description ?? "Recorded lessons for your college."}
        initials={viewer.initials}
        actions={<ActionLink href="/progress" icon="chart">My progress</ActionLink>}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          {course.videos.length === 0 ? (
            <EmptyState
              icon="video"
              title="No lessons in this course yet"
              description="Your faculty has not added a video. Check back later."
            />
          ) : (
            course.videos.map((video) => (
              <Panel key={video.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
                      Lesson {video.position + 1}
                    </p>
                    <h2 className="mt-1 text-[15px] font-bold text-ink">{video.title}</h2>
                    <p className="mt-0.5 text-[11.5px] text-slate-ink">{minutes(video.durationSec)}</p>
                  </div>
                  <VideoProgressButton
                    videoId={video.id}
                    completed={video.completed}
                    durationSec={video.durationSec}
                  />
                </div>

                <div className="mt-3 overflow-hidden rounded-xl bg-ink">
                  {video.playableUrl && video.scanStatus === "CLEAN" ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <video
                      controls
                      preload="metadata"
                      src={video.playableUrl}
                      className="aspect-video w-full"
                    />
                  ) : (
                    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 px-6 text-center">
                      <Icon name="videoOff" className="h-7 w-7 text-white/40" />
                      <p className="text-[12px] font-semibold text-white/80">
                        {video.scanStatus === "CLEAN"
                          ? "Playback link not available"
                          : "This lesson is still processing"}
                      </p>
                      <p className="max-w-[320px] text-[11px] leading-relaxed text-white/45">
                        The file is held in private storage. Your college must publish a signed
                        playback link before the video can play here.
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <Progress value={video.percent} height="h-1.5" className="flex-1" />
                  <span className="text-[10.5px] text-muted">{video.percent}% watched</span>
                </div>
              </Panel>
            ))
          )}
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Course progress" icon="target" />
            <p className="mt-3 text-[26px] leading-none font-bold text-ink">{course.progress}%</p>
            <Progress value={course.progress} className="mt-2" />
            <p className="mt-2 text-[11.5px] text-slate-ink">
              {course.completedLessons} of {course.lessons} lessons complete · {course.totalMinutes} min
            </p>
            {course.nextVideo ? (
              <p className="mt-3 rounded-xl bg-mist px-3 py-2 text-[11.5px] text-slate-ink">
                Next up: <span className="font-semibold text-ink">{course.nextVideo.title}</span>
              </p>
            ) : (
              <p className="mt-3 rounded-xl bg-teal-tint px-3 py-2 text-[11.5px] font-semibold text-teal-deep">
                You finished every lesson in this course.
              </p>
            )}
          </Panel>

          <Panel>
            <PanelHeader title="Lessons" icon="layers" />
            <ul className="mt-3 space-y-1.5">
              {course.videos.map((video) => (
                <li key={video.id}>
                  <a
                    href={`#lesson-${video.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-1 py-1.5 text-[11.5px] hover:bg-mist"
                  >
                    <span className="min-w-0 truncate text-ink">{video.title}</span>
                    {video.completed ? (
                      <Badge tone="green">Done</Badge>
                    ) : (
                      <span className="text-[10.5px] text-muted">{video.percent}%</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </section>
    </>
  );
}
