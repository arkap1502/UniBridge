import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import type { ResumeInput } from "@/lib/validation/student";

export type ResumePayload = {
  id: string | null;
  headline: string | null;
  summary: string | null;
  template: string;
  updatedAt: string | null;
  education: {
    institution: string;
    degree: string | null;
    field: string | null;
    startYear: number | null;
    endYear: number | null;
    grade: string | null;
  }[];
  experience: {
    organisation: string;
    role: string | null;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  }[];
  projects: { title: string; description: string | null; link: string | null }[];
  skills: { skill: string; level: string | null }[];
  certificates: { title: string; issuer: string | null; issuedOn: string | null }[];
  completeness: { filled: number; total: number; percent: number };
};

const EMPTY: ResumePayload = {
  id: null,
  headline: null,
  summary: null,
  template: "classic",
  updatedAt: null,
  education: [],
  experience: [],
  projects: [],
  skills: [],
  certificates: [],
  completeness: { filled: 0, total: 5, percent: 0 },
};

function completenessOf(input: {
  headline: string | null;
  summary: string | null;
  education: unknown[];
  experience: unknown[];
  projects: unknown[];
  skills: unknown[];
  certificates: unknown[];
}) {
  const sections = [
    Boolean(input.headline || input.summary),
    input.education.length > 0,
    input.experience.length > 0,
    input.projects.length > 0,
    input.skills.length > 0 || input.certificates.length > 0,
  ];
  const filled = sections.filter(Boolean).length;
  const total = sections.length;
  return { filled, total, percent: Math.round((filled / total) * 100) };
}

export async function getResume(userId: string): Promise<ResumePayload> {
  const resume = await prisma.resume.findFirst({
    where: { studentId: userId, deletedAt: null },
    include: {
      education: { orderBy: { position: "asc" } },
      experience: { orderBy: { position: "asc" } },
      projects: { orderBy: { position: "asc" } },
      skills: { orderBy: { position: "asc" } },
      certificates: { orderBy: { position: "asc" } },
    },
  });
  if (!resume) return EMPTY;

  const payload: ResumePayload = {
    id: resume.id,
    headline: resume.headline,
    summary: resume.summary,
    template: resume.template,
    updatedAt: resume.updatedAt.toISOString(),
    education: resume.education.map((row) => ({
      institution: row.institution,
      degree: row.degree,
      field: row.field,
      startYear: row.startYear,
      endYear: row.endYear,
      grade: row.grade,
    })),
    experience: resume.experience.map((row) => ({
      organisation: row.organisation,
      role: row.role,
      startDate: row.startDate,
      endDate: row.endDate,
      description: row.description,
    })),
    projects: resume.projects.map((row) => ({
      title: row.title,
      description: row.description,
      link: row.link,
    })),
    skills: resume.skills.map((row) => ({ skill: row.skill, level: row.level })),
    certificates: resume.certificates.map((row) => ({
      title: row.title,
      issuer: row.issuer,
      issuedOn: row.issuedOn,
    })),
    completeness: { filled: 0, total: 5, percent: 0 },
  };
  payload.completeness = completenessOf(payload);
  return payload;
}

/** Replaces the whole resume document in one transaction. */
export async function saveResume(userId: string, input: ResumeInput): Promise<ResumePayload> {
  await prisma.$transaction(async (tx) => {
    const resume = await tx.resume.upsert({
      where: { studentId: userId },
      create: {
        studentId: userId,
        headline: input.headline ?? null,
        summary: input.summary ?? null,
        template: input.template ?? "classic",
      },
      update: {
        headline: input.headline ?? null,
        summary: input.summary ?? null,
        template: input.template ?? "classic",
        deletedAt: null,
      },
    });

    await Promise.all([
      tx.resumeEducation.deleteMany({ where: { resumeId: resume.id } }),
      tx.resumeExperience.deleteMany({ where: { resumeId: resume.id } }),
      tx.resumeProject.deleteMany({ where: { resumeId: resume.id } }),
      tx.resumeSkill.deleteMany({ where: { resumeId: resume.id } }),
      tx.resumeCertificate.deleteMany({ where: { resumeId: resume.id } }),
    ]);

    if (input.education.length > 0) {
      await tx.resumeEducation.createMany({
        data: input.education.map((row, position) => ({
          resumeId: resume.id,
          institution: row.institution,
          degree: row.degree ?? null,
          field: row.field ?? null,
          startYear: row.startYear ?? null,
          endYear: row.endYear ?? null,
          grade: row.grade ?? null,
          position,
        })),
      });
    }
    if (input.experience.length > 0) {
      await tx.resumeExperience.createMany({
        data: input.experience.map((row, position) => ({
          resumeId: resume.id,
          organisation: row.organisation,
          role: row.role ?? null,
          startDate: row.startDate ?? null,
          endDate: row.endDate ?? null,
          description: row.description ?? null,
          position,
        })),
      });
    }
    if (input.projects.length > 0) {
      await tx.resumeProject.createMany({
        data: input.projects.map((row, position) => ({
          resumeId: resume.id,
          title: row.title,
          description: row.description ?? null,
          link: row.link ?? null,
          position,
        })),
      });
    }
    if (input.skills.length > 0) {
      await tx.resumeSkill.createMany({
        data: input.skills.map((row, position) => ({
          resumeId: resume.id,
          skill: row.skill,
          level: row.level ?? null,
          position,
        })),
      });
    }
    if (input.certificates.length > 0) {
      await tx.resumeCertificate.createMany({
        data: input.certificates.map((row, position) => ({
          resumeId: resume.id,
          title: row.title,
          issuer: row.issuer ?? null,
          issuedOn: row.issuedOn ?? null,
          position,
        })),
      });
    }
  });

  await recordAudit({
    action: "student.resume.saved",
    outcome: "SUCCESS",
    actorId: userId,
    detail: `${input.skills.length} skills, ${input.projects.length} projects`,
  });

  return getResume(userId);
}
