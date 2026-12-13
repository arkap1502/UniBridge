"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, putJson } from "@/lib/client/api";

type Education = {
  institution: string;
  degree: string | null;
  field: string | null;
  startYear: number | null;
  endYear: number | null;
  grade: string | null;
};
type Experience = {
  organisation: string;
  role: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
};
type Project = { title: string; description: string | null; link: string | null };
type Skill = { skill: string; level: string | null };
type Certificate = { title: string; issuer: string | null; issuedOn: string | null };

export type ResumeDocument = {
  headline: string | null;
  summary: string | null;
  template: string;
  education: Education[];
  experience: Experience[];
  projects: Project[];
  skills: Skill[];
  certificates: Certificate[];
};

const emptyEducation: Education = {
  institution: "",
  degree: "",
  field: "",
  startYear: null,
  endYear: null,
  grade: "",
};
const emptyExperience: Experience = {
  organisation: "",
  role: "",
  startDate: "",
  endDate: "",
  description: "",
};
const emptyProject: Project = { title: "", description: "", link: "" };
const emptySkill: Skill = { skill: "", level: "" };
const emptyCertificate: Certificate = { title: "", issuer: "", issuedOn: "" };

const inputClass =
  "h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal";
const textAreaClass =
  "w-full rounded-lg border border-line bg-white px-2.5 py-2 text-[12px] text-ink outline-none focus:border-teal";

export function ResumeEditor({ initial }: { initial: ResumeDocument }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ResumeDocument>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function patch(update: Partial<ResumeDocument>) {
    setDraft((prev) => ({ ...prev, ...update }));
    setSaved(false);
  }

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await putJson("/api/v1/student/resume", {
        headline: draft.headline ?? undefined,
        summary: draft.summary ?? undefined,
        template: (["classic", "modern", "compact"] as string[]).includes(draft.template)
          ? draft.template
          : "classic",
        education: draft.education
          .filter((row) => row.institution.trim().length > 0)
          .map((row) => ({
            institution: row.institution.trim(),
            degree: row.degree?.trim() || undefined,
            field: row.field?.trim() || undefined,
            startYear: row.startYear ?? undefined,
            endYear: row.endYear ?? undefined,
            grade: row.grade?.trim() || undefined,
          })),
        experience: draft.experience
          .filter((row) => row.organisation.trim().length > 0)
          .map((row) => ({
            organisation: row.organisation.trim(),
            role: row.role?.trim() || undefined,
            startDate: row.startDate?.trim() || undefined,
            endDate: row.endDate?.trim() || undefined,
            description: row.description?.trim() || undefined,
          })),
        projects: draft.projects
          .filter((row) => row.title.trim().length > 0)
          .map((row) => ({
            title: row.title.trim(),
            description: row.description?.trim() || undefined,
            link: row.link?.trim() || undefined,
          })),
        skills: draft.skills
          .filter((row) => row.skill.trim().length > 0)
          .map((row) => ({ skill: row.skill.trim(), level: row.level?.trim() || undefined })),
        certificates: draft.certificates
          .filter((row) => row.title.trim().length > 0)
          .map((row) => ({
            title: row.title.trim(),
            issuer: row.issuer?.trim() || undefined,
            issuedOn: row.issuedOn?.trim() || undefined,
          })),
      });
      setSaved(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save your resume.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {saved ? <Alert tone="success">Resume saved.</Alert> : null}

      <Field label="Headline">
        <input
          className={inputClass}
          value={draft.headline ?? ""}
          maxLength={120}
          placeholder="Final-year Computer Science student"
          onChange={(event) => patch({ headline: event.target.value })}
        />
      </Field>

      <Field label="Professional summary">
        <textarea
          className={textAreaClass}
          rows={4}
          maxLength={1200}
          value={draft.summary ?? ""}
          onChange={(event) => patch({ summary: event.target.value })}
        />
      </Field>

      <Field label="Template">
        <select
          className={inputClass}
          value={draft.template}
          onChange={(event) => patch({ template: event.target.value })}
        >
          <option value="classic">Classic</option>
          <option value="modern">Modern</option>
          <option value="compact">Compact</option>
        </select>
      </Field>

      <Section
        title="Education"
        onAdd={() => patch({ education: [...draft.education, { ...emptyEducation }] })}
      >
        {draft.education.map((row, index) => (
          <Row
            key={index}
            onRemove={() =>
              patch({ education: draft.education.filter((_, position) => position !== index) })
            }
          >
            <input
              className={inputClass}
              placeholder="Institution"
              value={row.institution}
              onChange={(event) => {
                const next = [...draft.education];
                next[index] = { ...row, institution: event.target.value };
                patch({ education: next });
              }}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                className={inputClass}
                placeholder="Degree"
                value={row.degree ?? ""}
                onChange={(event) => {
                  const next = [...draft.education];
                  next[index] = { ...row, degree: event.target.value };
                  patch({ education: next });
                }}
              />
              <input
                className={inputClass}
                placeholder="Field"
                value={row.field ?? ""}
                onChange={(event) => {
                  const next = [...draft.education];
                  next[index] = { ...row, field: event.target.value };
                  patch({ education: next });
                }}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                className={inputClass}
                type="number"
                placeholder="Start year"
                value={row.startYear ?? ""}
                onChange={(event) => {
                  const next = [...draft.education];
                  next[index] = { ...row, startYear: event.target.value ? Number(event.target.value) : null };
                  patch({ education: next });
                }}
              />
              <input
                className={inputClass}
                type="number"
                placeholder="End year"
                value={row.endYear ?? ""}
                onChange={(event) => {
                  const next = [...draft.education];
                  next[index] = { ...row, endYear: event.target.value ? Number(event.target.value) : null };
                  patch({ education: next });
                }}
              />
              <input
                className={inputClass}
                placeholder="Grade / CGPA"
                value={row.grade ?? ""}
                onChange={(event) => {
                  const next = [...draft.education];
                  next[index] = { ...row, grade: event.target.value };
                  patch({ education: next });
                }}
              />
            </div>
          </Row>
        ))}
      </Section>

      <Section
        title="Experience and internships"
        onAdd={() => patch({ experience: [...draft.experience, { ...emptyExperience }] })}
      >
        {draft.experience.map((row, index) => (
          <Row
            key={index}
            onRemove={() =>
              patch({ experience: draft.experience.filter((_, position) => position !== index) })
            }
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                className={inputClass}
                placeholder="Organisation"
                value={row.organisation}
                onChange={(event) => {
                  const next = [...draft.experience];
                  next[index] = { ...row, organisation: event.target.value };
                  patch({ experience: next });
                }}
              />
              <input
                className={inputClass}
                placeholder="Role"
                value={row.role ?? ""}
                onChange={(event) => {
                  const next = [...draft.experience];
                  next[index] = { ...row, role: event.target.value };
                  patch({ experience: next });
                }}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                className={inputClass}
                placeholder="Start (e.g. Jun 2025)"
                value={row.startDate ?? ""}
                onChange={(event) => {
                  const next = [...draft.experience];
                  next[index] = { ...row, startDate: event.target.value };
                  patch({ experience: next });
                }}
              />
              <input
                className={inputClass}
                placeholder="End (or Present)"
                value={row.endDate ?? ""}
                onChange={(event) => {
                  const next = [...draft.experience];
                  next[index] = { ...row, endDate: event.target.value };
                  patch({ experience: next });
                }}
              />
            </div>
            <textarea
              className={textAreaClass}
              rows={2}
              placeholder="What you did"
              value={row.description ?? ""}
              onChange={(event) => {
                const next = [...draft.experience];
                next[index] = { ...row, description: event.target.value };
                patch({ experience: next });
              }}
            />
          </Row>
        ))}
      </Section>

      <Section
        title="Projects"
        onAdd={() => patch({ projects: [...draft.projects, { ...emptyProject }] })}
      >
        {draft.projects.map((row, index) => (
          <Row
            key={index}
            onRemove={() =>
              patch({ projects: draft.projects.filter((_, position) => position !== index) })
            }
          >
            <input
              className={inputClass}
              placeholder="Project name"
              value={row.title}
              onChange={(event) => {
                const next = [...draft.projects];
                next[index] = { ...row, title: event.target.value };
                patch({ projects: next });
              }}
            />
            <textarea
              className={textAreaClass}
              rows={2}
              placeholder="What it does"
              value={row.description ?? ""}
              onChange={(event) => {
                const next = [...draft.projects];
                next[index] = { ...row, description: event.target.value };
                patch({ projects: next });
              }}
            />
            <input
              className={inputClass}
              placeholder="https:// link (optional)"
              value={row.link ?? ""}
              onChange={(event) => {
                const next = [...draft.projects];
                next[index] = { ...row, link: event.target.value };
                patch({ projects: next });
              }}
            />
          </Row>
        ))}
      </Section>

      <Section
        title="Skills"
        onAdd={() => patch({ skills: [...draft.skills, { ...emptySkill }] })}
      >
        {draft.skills.map((row, index) => (
          <div key={index} className="flex items-start gap-2">
            <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_140px]">
              <input
                className={inputClass}
                placeholder="Skill"
                value={row.skill}
                onChange={(event) => {
                  const next = [...draft.skills];
                  next[index] = { ...row, skill: event.target.value };
                  patch({ skills: next });
                }}
              />
              <input
                className={inputClass}
                placeholder="Level"
                value={row.level ?? ""}
                onChange={(event) => {
                  const next = [...draft.skills];
                  next[index] = { ...row, level: event.target.value };
                  patch({ skills: next });
                }}
              />
            </div>
            <button
              type="button"
              aria-label="Remove skill"
              onClick={() => patch({ skills: draft.skills.filter((_, position) => position !== index) })}
              className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-line text-slate-ink hover:text-danger"
            >
              <Icon name="trash" className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </Section>

      <Section
        title="Certifications and achievements"
        onAdd={() => patch({ certificates: [...draft.certificates, { ...emptyCertificate }] })}
      >
        {draft.certificates.map((row, index) => (
          <Row
            key={index}
            onRemove={() =>
              patch({
                certificates: draft.certificates.filter((_, position) => position !== index),
              })
            }
          >
            <input
              className={inputClass}
              placeholder="Title"
              value={row.title}
              onChange={(event) => {
                const next = [...draft.certificates];
                next[index] = { ...row, title: event.target.value };
                patch({ certificates: next });
              }}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                className={inputClass}
                placeholder="Issuer"
                value={row.issuer ?? ""}
                onChange={(event) => {
                  const next = [...draft.certificates];
                  next[index] = { ...row, issuer: event.target.value };
                  patch({ certificates: next });
                }}
              />
              <input
                className={inputClass}
                placeholder="Issued on"
                value={row.issuedOn ?? ""}
                onChange={(event) => {
                  const next = [...draft.certificates];
                  next[index] = { ...row, issuedOn: event.target.value };
                  patch({ certificates: next });
                }}
              />
            </div>
          </Row>
        ))}
      </Section>

      <div className="flex flex-wrap items-center gap-2 border-t border-line-soft pt-4">
        <Button type="button" onClick={save} disabled={busy} className="w-auto px-4">
          {busy ? "Saving…" : "Save resume"}
        </Button>
        <a
          href="/api/v1/student/resume/pdf"
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-[14px] font-semibold text-ink transition hover:bg-mist"
        >
          <Icon name="download" className="h-4 w-4" /> Download PDF
        </a>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11.5px] font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}

function Section({
  title,
  onAdd,
  children,
}: {
  title: string;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line-soft p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-bold text-ink">{title}</h3>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-semibold text-ink hover:bg-mist"
        >
          <Icon name="plus" className="h-3 w-3" /> Add
        </button>
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Row({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="space-y-2 rounded-lg border border-line-soft bg-mist/30 p-2">
      {children}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-ink hover:text-danger"
        >
          <Icon name="trash" className="h-3 w-3" /> Remove
        </button>
      </div>
    </div>
  );
}
