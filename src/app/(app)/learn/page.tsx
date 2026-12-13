import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { ActionLink, Badge, EmptyState, Panel, Progress } from "@/components/app/ui";
import { listCourses } from "@/lib/student/learn";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

export default async function LearnPage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const collegeId = viewer.context.college?.id ?? "";

  let courses = [] as Awaited<ReturnType<typeof listCourses>>;
  let error: string | null = null;
  if (userId !== "preview" && collegeId) {
    try {
      courses = await listCourses(userId, collegeId);
    } catch {
      error = "Could not load your college's lessons.";
    }
  }

  const inProgress = courses.find((course) => course.progress > 0 && course.progress < 100) ?? null;
  const lessons = courses.reduce((sum, course) => sum + course.lessons, 0);

  return (
    <>
      <PageHeader
        eyebrow="Study"
        title="Learn"
        description="Lessons recorded by your college. Watch a lesson, then practise the topic in a daily test."
        initials={viewer.initials}
        actions={
          <ActionLink href="/progress" icon="chart">
            My progress
          </ActionLink>
        }
      />

      {inProgress ? (
        <section className="mt-6">
          <div className="app-card overflow-hidden">
            <div className="grid gap-0 sm:grid-cols-[1.1fr_1fr]">
              <div className="relative flex min-h-[190px] items-center justify-center bg-gradient-to-br from-teal/30 via-ink to-ink-soft">
                <div aria-hidden="true" className="ink-grid absolute inset-0" />
                <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-ink shadow-lg">
                  <Icon name="play" className="ml-0.5 h-6 w-6" />
                </span>
                <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal" /> Continue where you left off
                </span>
              </div>
              <div className="p-5">
                <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
                  Continue watching
                </p>
                <h2 className="mt-1.5 text-[17px] font-bold text-ink">{inProgress.title}</h2>
                <p className="mt-0.5 text-[12px] text-slate-ink">
                  {inProgress.completedLessons} of {inProgress.lessons} lessons finished
                </p>

                <div className="mt-4 flex items-baseline justify-between text-[11.5px]">
                  <span className="text-slate-ink">{inProgress.totalMinutes} min total</span>
                  <span className="font-semibold text-ink">{inProgress.progress}%</span>
                </div>
                <Progress value={inProgress.progress} className="mt-1.5" />

                <Link
                  href={`/learn/${inProgress.id}`}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                >
                  <Icon name="play" className="h-3 w-3" /> Resume
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[12px] font-semibold text-ink">Your college&apos;s tracks</span>
        <span className="text-[11.5px] text-slate-ink">
          {courses.length} track{courses.length === 1 ? "" : "s"} · {lessons} lessons
        </span>
      </section>

      {error ? (
        <div className="mt-4 rounded-xl border border-danger/30 bg-danger-tint px-4 py-3 text-[12.5px] text-[#991b1b]">
          {error}
        </div>
      ) : null}

      <section className="mt-4">
        {courses.length === 0 ? (
          <EmptyState
            icon="bookOpen"
            title="No lessons yet"
            description="Your college has not published a course. Check back after your faculty uploads one."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {courses.map((course) => (
              <Link
                key={course.id}
                href={`/learn/${course.id}`}
                className="app-card-interactive flex flex-col overflow-hidden"
              >
                <div className="relative flex h-[104px] items-center justify-center bg-gradient-to-br from-teal/25 via-teal-tint to-white">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm">
                    <Icon name={course.progress === 100 ? "check" : "play"} className="h-4 w-4" />
                  </span>
                  {course.tag ? (
                    <span className="absolute top-2.5 left-2.5 rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-bold text-ink">
                      {course.tag}
                    </span>
                  ) : null}
                  <span className="absolute top-2.5 right-2.5 rounded-md bg-ink/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                    {course.totalMinutes} min
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <h3 className="text-[13px] leading-snug font-semibold text-ink">{course.title}</h3>
                  <p className="mt-0.5 text-[11px] text-slate-ink">
                    {course.department ?? "All departments"} · {course.lessons} lessons
                  </p>

                  <div className="mt-auto pt-3">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="text-slate-ink">
                        {course.progress === 0
                          ? "Not started"
                          : course.progress === 100
                            ? "Completed"
                            : `${course.progress}% complete`}
                      </span>
                      <span className="font-semibold text-ink">{course.level ?? "All levels"}</span>
                    </div>
                    <Progress
                      value={course.progress}
                      height="h-1.5"
                      className="mt-1.5"
                      tone={course.progress === 100 ? "positive" : "teal"}
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <Panel className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
            <Icon name="award" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Finish a track, earn progress</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              Completed lessons raise the progress part of your job match score.
            </p>
          </div>
        </Panel>
        <Panel className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
            <Icon name="shield" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Only your college</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              Lessons are scoped to your college. Private storage keys never reach your browser.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}
