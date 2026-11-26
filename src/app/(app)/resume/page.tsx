import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { ProgressRing } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { Badge, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { resumeProfile, resumeSuggestions, resumeVersions } from "@/lib/app-data";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Resume" };
export const dynamic = "force-dynamic";

export default async function ResumePage() {
  const viewer = await requireStudent();
  const openSuggestions = resumeSuggestions.filter((item) => !item.done).length;

  return (
    <>
      <PageHeader
        eyebrow="Profile"
        title="My resume"
        description="One resume, kept up to date. Your placement cell shares this version with employers you apply to."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="download" className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
            >
              <Icon name="edit" className="h-3.5 w-3.5" /> Edit
            </button>
          </div>
        }
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <article className="app-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft bg-mist/70 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-teal-deep ring-1 ring-line">
                <Icon name="resume" className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11.5px] font-semibold text-slate-ink">
                Placement cell v3 · updated 12 Nov
              </span>
            </div>
            <Badge tone="green">Visible to matched employers</Badge>
          </div>

          <div className="px-5 py-6 sm:px-7">
            <header className="border-b border-line pb-4">
              <h2 className="text-[22px] leading-tight font-bold tracking-tight text-ink">
                {resumeProfile.name}
              </h2>
              <p className="mt-0.5 text-[13px] font-medium text-teal-deep">{resumeProfile.headline}</p>
              <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-slate-ink">
                <li className="inline-flex items-center gap-1">
                  <Icon name="mail" className="h-3 w-3" /> {resumeProfile.email}
                </li>
                <li className="inline-flex items-center gap-1">
                  <Icon name="idCard" className="h-3 w-3" /> {resumeProfile.phone}
                </li>
                <li className="inline-flex items-center gap-1">
                  <Icon name="building" className="h-3 w-3" /> {resumeProfile.location}
                </li>
              </ul>
              <p className="mt-1.5 text-[11px] text-teal-deep">
                {resumeProfile.links.join("  ·  ")}
              </p>
            </header>

            <section className="mt-4">
              <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                Summary
              </h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/85">
                {resumeProfile.summary}
              </p>
            </section>

            <section className="mt-4">
              <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                Experience
              </h3>
              {resumeProfile.experience.map((role) => (
                <div key={role.role} className="mt-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[12.5px] font-semibold text-ink">{role.role}</p>
                    <p className="text-[11px] text-slate-ink">{role.period}</p>
                  </div>
                  <p className="text-[11.5px] text-teal-deep">{role.company}</p>
                  <ul className="mt-1 space-y-1">
                    {role.points.map((point) => (
                      <li key={point} className="flex gap-1.5 text-[12px] leading-relaxed text-ink/80">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-muted" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            <section className="mt-4">
              <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                Projects
              </h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {resumeProfile.projects.map((project) => (
                  <div key={project.name} className="rounded-lg border border-line-soft bg-mist/40 p-2.5">
                    <p className="text-[12px] font-semibold text-ink">{project.name}</p>
                    <p className="text-[10.5px] text-teal-deep">{project.stack}</p>
                    <ul className="mt-1 space-y-0.5">
                      {project.points.map((point) => (
                        <li key={point} className="text-[11px] leading-relaxed text-slate-ink">
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
              <div>
                <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                  Education
                </h3>
                <p className="mt-1.5 text-[12px] font-semibold text-ink">{resumeProfile.education.course}</p>
                <p className="text-[11.5px] text-slate-ink">{resumeProfile.education.college}</p>
                <p className="mt-0.5 text-[11px] text-slate-ink">
                  {resumeProfile.education.period} · {resumeProfile.education.score}
                </p>
              </div>
              <div>
                <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                  Certifications
                </h3>
                <ul className="mt-1.5 space-y-1">
                  {resumeProfile.certifications.map((item) => (
                    <li key={item} className="flex items-start gap-1.5 text-[11.5px] text-ink/80">
                      <Icon name="award" className="mt-0.5 h-3 w-3 shrink-0 text-amber" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="mt-4 border-t border-line pt-3">
              <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                Skills
              </h3>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {resumeProfile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-mist px-2.5 py-1 text-[11px] font-semibold text-ink"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          </div>
        </article>

        <div className="space-y-4">
          <Panel>
            <div className="flex items-center gap-4">
              <ProgressRing value={78} size={96} stroke={9} caption="ready" label="Resume completeness" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink">Almost placement ready</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-ink">
                  {openSuggestions} suggestions left. Fix both to clear your placement-cell review.
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2.5">
              {[
                { label: "Contact & links", value: 100 },
                { label: "Experience", value: 85 },
                { label: "Projects", value: 70 },
                { label: "Skills", value: 60 },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-slate-ink">{row.label}</span>
                    <span className="tabular font-semibold text-ink">{row.value}%</span>
                  </div>
                  <Progress value={row.value} height="h-1.5" className="mt-1" tone={row.value < 70 ? "amber" : "teal"} />
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Mentor suggestions"
              description="Small edits that measurably improve shortlisting"
              icon="sparkles"
            />
            <ul className="mt-3 space-y-2">
              {resumeSuggestions.map((item) => (
                <li
                  key={item.title}
                  className={
                    item.done
                      ? "rounded-xl border border-line-soft bg-mist/50 p-3"
                      : "rounded-xl border border-line bg-white p-3"
                  }
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={
                        item.done
                          ? "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-positive text-white"
                          : "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line bg-white text-muted"
                      }
                    >
                      {item.done ? <Icon name="check" className="h-2.5 w-2.5" strokeWidth={3} /> : null}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={
                          item.done
                            ? "text-[12px] font-semibold text-slate-ink line-through"
                            : "text-[12px] font-semibold text-ink"
                        }
                      >
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-ink">{item.body}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Versions" icon="layers" />
            <ul className="mt-3 divide-y divide-line-soft">
              {resumeVersions.map((version) => (
                <li key={version.label} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold text-ink">{version.label}</p>
                    <p className="text-[10.5px] text-slate-ink">{version.note}</p>
                  </div>
                  <span className="whitespace-nowrap text-[10.5px] text-muted">{version.date}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <section>
            <SectionHeading title="Privacy" className="mb-2" />
            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
              <Icon name="lock" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
              Your phone number is masked for employers until you accept an interview.
            </p>
          </section>
        </div>
      </section>
    </>
  );
}
