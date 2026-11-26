import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { ActionLink, Badge, FilterPills, Panel, Progress } from "@/components/app/ui";
import { continueLearning, learnCategories, learnModules } from "@/lib/app-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

const thumbTone = {
  teal: "from-teal/25 via-teal-tint to-white",
  blue: "from-[#3b82f6]/20 via-[#dbeafe] to-white",
  amber: "from-amber/25 via-amber-tint to-white",
} as const;

export default async function LearnPage() {
  const viewer = await requireStudent();

  return (
    <>
      <PageHeader
        eyebrow="Study"
        title="Learn"
        description="Short lessons recorded by your college and curated for placement season."
        initials={viewer.initials}
        actions={<ActionLink href="/progress" icon="chart">My progress</ActionLink>}
      />

      <section className="mt-6">
        <div className="app-card overflow-hidden">
          <div className="grid gap-0 sm:grid-cols-[1.1fr_1fr]">
            <div className="relative flex min-h-[190px] items-center justify-center bg-gradient-to-br from-teal/30 via-ink to-ink-soft">
              <div aria-hidden="true" className="ink-grid absolute inset-0" />
              <button
                type="button"
                aria-label="Resume lesson"
                className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-ink shadow-lg transition hover:scale-105"
              >
                <Icon name="play" className="ml-0.5 h-6 w-6" />
              </button>
              <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-1 text-[10.5px] font-semibold text-white backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-teal" /> Continue where you left off
              </span>
            </div>
            <div className="p-5">
              <p className="text-[10.5px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
                Continue watching
              </p>
              <h2 className="mt-1.5 text-[17px] font-bold text-ink">{continueLearning.title}</h2>
              <p className="mt-0.5 text-[12px] text-slate-ink">{continueLearning.lesson}</p>

              <div className="mt-4 flex items-baseline justify-between text-[11.5px]">
                <span className="text-slate-ink">{continueLearning.minutesLeft} min left</span>
                <span className="font-semibold text-ink">{continueLearning.progress}%</span>
              </div>
              <Progress value={continueLearning.progress} className="mt-1.5" />

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep"
                >
                  <Icon name="play" className="h-3 w-3" /> Resume
                </button>
                <button
                  type="button"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 text-[12px] font-semibold text-ink transition hover:bg-mist"
                >
                  <Icon name="download" className="h-3 w-3" /> Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <FilterPills items={learnCategories} active="All tracks" />
        <span className="text-[11.5px] text-slate-ink">12 tracks · 68 lessons</span>
      </section>

      <section className="mt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {learnModules.map((module) => (
            <article key={module.id} className="app-card-interactive flex flex-col overflow-hidden">
              <div className={`relative flex h-[104px] items-center justify-center bg-gradient-to-br ${thumbTone[module.tone]}`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm">
                  <Icon name={module.progress === 100 ? "check" : "play"} className="h-4 w-4" />
                </span>
                <span className="absolute top-2.5 left-2.5 rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-bold text-ink">
                  {module.tag}
                </span>
                <span className="absolute top-2.5 right-2.5 rounded-md bg-ink/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {module.minutes} min
                </span>
              </div>

              <div className="flex flex-1 flex-col p-3.5">
                <h3 className="text-[13px] leading-snug font-semibold text-ink">{module.title}</h3>
                <p className="mt-0.5 text-[11px] text-slate-ink">
                  {module.tutor} · {module.lessons} lessons
                </p>

                <div className="mt-auto pt-3">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-slate-ink">
                      {module.progress === 0
                        ? "Not started"
                        : module.progress === 100
                          ? "Completed"
                          : `${module.progress}% complete`}
                    </span>
                    <span className="font-semibold text-ink">{module.level}</span>
                  </div>
                  <Progress
                    value={module.progress}
                    height="h-1.5"
                    className="mt-1.5"
                    tone={module.progress === 100 ? "positive" : "teal"}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <Panel className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
            <Icon name="award" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Finish a track, earn a badge</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              Completed tracks appear on your resume and in the placement cell&apos;s shortlist view.
            </p>
          </div>
        </Panel>
        <Panel className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
            <Icon name="users" className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[12.5px] font-semibold text-ink">Learn with your batch</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-ink">
              48 students from CSE are on the SQL track this week. Your department average is 74%.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}
