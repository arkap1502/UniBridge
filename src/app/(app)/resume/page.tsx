import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { ProgressRing } from "@/components/app/charts";
import { Icon } from "@/components/app/icons";
import { ResumeEditor } from "@/components/app/resume-editor";
import { Badge, EmptyState, Panel, PanelHeader, Progress } from "@/components/app/ui";
import { getResume } from "@/lib/student/resume";
import { getStudentProfile } from "@/lib/student/profile";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Resume" };
export const dynamic = "force-dynamic";

export default async function ResumePage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;
  const hasData = userId !== "preview";

  const [resume, profile] = hasData
    ? await Promise.all([
        getResume(userId).catch(() => null),
        getStudentProfile(userId).catch(() => null),
      ])
    : [null, null];

  const name = profile?.fullName ?? viewer.context.student?.fullName ?? viewer.name;
  const contactLine = [profile?.email ?? viewer.context.user.email, profile?.phone]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PageHeader
        eyebrow="Profile"
        title="My resume"
        description="One resume, kept up to date. Your placement cell shares this version with employers you apply to."
        initials={viewer.initials}
        actions={
          <div className="flex items-center gap-2">
            <a
              href="/api/v1/student/resume/pdf"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
            >
              <Icon name="download" className="h-3.5 w-3.5" /> PDF
            </a>
            <a
              href="#editor"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
            >
              <Icon name="edit" className="h-3.5 w-3.5" /> Edit
            </a>
          </div>
        }
      />

      {!resume ? (
        <section className="mt-6">
          <EmptyState
            icon="resume"
            title="Add your resume to start applying"
            description="Fill the editor below. You can add education, projects, skills and certifications."
          />
        </section>
      ) : null}

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <article className="app-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft bg-mist/70 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white text-teal-deep ring-1 ring-line">
                <Icon name="resume" className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11.5px] font-semibold text-slate-ink">
                {resume?.updatedAt
                  ? `Updated ${new Date(resume.updatedAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}`
                  : "Not saved yet"}
              </span>
            </div>
            <Badge tone="green">Visible to matched employers</Badge>
          </div>

          <div className="px-5 py-6 sm:px-7">
            <header className="border-b border-line pb-4">
              <h2 className="text-[22px] leading-tight font-bold tracking-tight text-ink">{name}</h2>
              {resume?.headline ? (
                <p className="mt-0.5 text-[13px] font-medium text-teal-deep">{resume.headline}</p>
              ) : (
                <p className="mt-0.5 text-[13px] font-medium text-teal-deep">
                  {profile?.department ?? "Student"}
                  {profile?.course ? ` · ${profile.course}` : ""}
                </p>
              )}
              <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-slate-ink">
                <li className="inline-flex items-center gap-1">
                  <Icon name="mail" className="h-3 w-3" /> {contactLine}
                </li>
                {profile?.college.name ? (
                  <li className="inline-flex items-center gap-1">
                    <Icon name="building" className="h-3 w-3" /> {profile.college.name}
                  </li>
                ) : null}
                {profile?.rollNumber ? (
                  <li className="inline-flex items-center gap-1">
                    <Icon name="idCard" className="h-3 w-3" /> {profile.rollNumber}
                  </li>
                ) : null}
              </ul>
            </header>

            {resume?.summary ? (
              <section className="mt-4">
                <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                  Summary
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink/85">{resume.summary}</p>
              </section>
            ) : null}

            {resume?.experience.length ? (
              <section className="mt-4">
                <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                  Experience
                </h3>
                {resume.experience.map((role, index) => (
                  <div key={index} className="mt-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[12.5px] font-semibold text-ink">
                        {role.role ?? "Role"}
                      </p>
                      <p className="text-[11px] text-slate-ink">
                        {[role.startDate, role.endDate].filter(Boolean).join(" – ")}
                      </p>
                    </div>
                    <p className="text-[11.5px] text-teal-deep">{role.organisation}</p>
                    {role.description ? (
                      <p className="mt-1 text-[12px] leading-relaxed text-ink/80">{role.description}</p>
                    ) : null}
                  </div>
                ))}
              </section>
            ) : null}

            {resume?.projects.length ? (
              <section className="mt-4">
                <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                  Projects
                </h3>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {resume.projects.map((project, index) => (
                    <div key={index} className="rounded-lg border border-line-soft bg-mist/40 p-2.5">
                      <p className="text-[12px] font-semibold text-ink">{project.title}</p>
                      {project.description ? (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-ink">
                          {project.description}
                        </p>
                      ) : null}
                      {project.link ? (
                        <a
                          href={project.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-[10.5px] text-teal-deep underline"
                        >
                          Project link
                        </a>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {resume?.education.length ? (
              <section className="mt-4 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                    Education
                  </h3>
                  {resume.education.map((row, index) => (
                    <div key={index} className="mt-1.5">
                      <p className="text-[12px] font-semibold text-ink">
                        {[row.degree, row.field].filter(Boolean).join(" · ") || row.institution}
                      </p>
                      <p className="text-[11.5px] text-slate-ink">{row.institution}</p>
                      <p className="mt-0.5 text-[11px] text-slate-ink">
                        {[row.startYear, row.endYear].filter(Boolean).join(" – ")}
                        {row.grade ? ` · ${row.grade}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
                {resume.certificates.length ? (
                  <div>
                    <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                      Certifications
                    </h3>
                    <ul className="mt-1.5 space-y-1">
                      {resume.certificates.map((item, index) => (
                        <li key={index} className="flex items-start gap-1.5 text-[11.5px] text-ink/80">
                          <Icon name="award" className="mt-0.5 h-3 w-3 shrink-0 text-amber" />
                          {item.title}
                          {item.issuer ? ` · ${item.issuer}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>
            ) : null}

            {resume?.skills.length ? (
              <section className="mt-4 border-t border-line pt-3">
                <h3 className="text-[10.5px] font-bold tracking-[0.14em] text-slate-ink uppercase">
                  Skills
                </h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {resume.skills.map((skill, index) => (
                    <span
                      key={index}
                      className="rounded-full bg-mist px-2.5 py-1 text-[11px] font-semibold text-ink"
                    >
                      {skill.skill}
                      {skill.level ? ` · ${skill.level}` : ""}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </article>

        <div className="space-y-4">
          <Panel>
            <div className="flex items-center gap-4">
              <ProgressRing
                value={resume?.completeness.percent ?? 0}
                size={96}
                stroke={9}
                caption="ready"
                label="Resume completeness"
              />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink">
                  {(resume?.completeness.percent ?? 0) >= 80
                    ? "Placement ready"
                    : "Almost placement ready"}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-ink">
                  {resume
                    ? `${resume.completeness.filled} of ${resume.completeness.total} sections filled.`
                    : "Start with your headline and summary."}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2.5">
              {[
                {
                  label: "Summary",
                  value: resume?.summary || resume?.headline ? 100 : 0,
                },
                { label: "Education", value: resume?.education.length ? 100 : 0 },
                { label: "Experience", value: resume?.experience.length ? 100 : 0 },
                { label: "Projects", value: resume?.projects.length ? 100 : 0 },
                { label: "Skills", value: resume?.skills.length ? 100 : 0 },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-slate-ink">{row.label}</span>
                    <span className="tabular font-semibold text-ink">{row.value}%</span>
                  </div>
                  <Progress
                    value={row.value}
                    height="h-1.5"
                    className="mt-1"
                    tone={row.value < 70 ? "amber" : "teal"}
                  />
                </div>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Improve your match" icon="sparkles" />
            <ul className="mt-3 space-y-2 text-[11.5px] leading-relaxed text-slate-ink">
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-teal-deep" />
                List every skill the roles you want ask for.
              </li>
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-teal-deep" />
                Add one project with a measurable result.
              </li>
              <li className="flex gap-2">
                <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-teal-deep" />
                Keep the summary to three lines.
              </li>
            </ul>
          </Panel>

          <section>
            <SectionHeading title="Privacy" className="mb-2" />
            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-ink">
              <Icon name="lock" className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
              Employers only see the snapshot you send with an application.
            </p>
          </section>
        </div>
      </section>

      <section id="editor" className="mt-6 scroll-mt-24">
        <SectionHeading
          title="Edit resume"
          description="Each change is saved to your student record in PostgreSQL."
        />
        <Panel>
          <ResumeEditor
            initial={{
              headline: resume?.headline ?? null,
              summary: resume?.summary ?? null,
              template: resume?.template ?? "classic",
              education: resume?.education ?? [],
              experience: resume?.experience ?? [],
              projects: resume?.projects ?? [],
              skills: resume?.skills ?? [],
              certificates: resume?.certificates ?? [],
            }}
          />
        </Panel>
      </section>
    </>
  );
}
