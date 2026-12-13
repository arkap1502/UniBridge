import "server-only";

import { prisma } from "@/lib/db";
import { addDays, startOfDay } from "@/lib/student/dates";
import {
  ROLES,
  normaliseSkill,
  resolveDomainGroup,
  skillsMatch,
  textMentionsSkill,
  type CatalogueRole,
  type DomainGroup,
} from "@/lib/career/catalogue";
import { STRENGTH_WEIGHT, type EvidenceStrength } from "@/lib/career/evidence";

export { EVIDENCE_STRENGTH_LABEL, STRENGTH_WEIGHT } from "@/lib/career/evidence";
export type { EvidenceStrength } from "@/lib/career/evidence";

/**
 * A student's capability profile, built only from data they already gave
 * UniBridge: resume, projects, certificates, finished videos and daily-test
 * answers. Selecting a domain is never treated as proof of a skill.
 */

export type EvidenceKind = "ASSESSMENT" | "PROJECT" | "CERTIFICATE" | "COURSE" | "RESUME";

export type EvidenceSource = { kind: EvidenceKind; label: string };

export type SkillEvidence = {
  skill: string;
  strength: EvidenceStrength;
  sources: EvidenceSource[];
  /** Daily-test score for topics that mention this skill, 0-100. */
  topicScore: number | null;
};

export type TopicScore = { topic: string; score: number; attempted: number };

export type CapabilityProfile = {
  studentId: string;
  domain: string;
  domainGroup: DomainGroup;
  graduationYear: number | null;
  preferredLocation: string | null;
  preferredWorkMode: string | null;
  skills: SkillEvidence[];
  projects: { title: string; description: string | null; link: string | null }[];
  certificates: { title: string; issuer: string | null }[];
  courses: { title: string; completed: number; total: number }[];
  assessment: { average: number | null; testsTaken: number; topicMastery: TopicScore[] };
  resume: { exists: boolean; completeness: number; updatedAt: string | null };
  experienceCount: number;
  streakDays: number;
  courseCompletion: number;
  targetRoleIds: string[];
  goal: string | null;
  interests: string[];
};

export type SkillMatchRow = {
  skill: string;
  strength: EvidenceStrength | "MISSING";
  sources: EvidenceSource[];
  topicScore: number | null;
};

export type RoleCoverage = {
  matched: SkillMatchRow[];
  missing: SkillMatchRow[];
  /** Weighted share of the role's required skills the student can show, 0-100. */
  percent: number;
};

const STRENGTH_ORDER: EvidenceStrength[] = ["WEAK", "DECLARED", "SUPPORTED", "DEMONSTRATED"];

function strongest(values: EvidenceStrength[]): EvidenceStrength {
  return values.reduce<EvidenceStrength>(
    (best, value) => (STRENGTH_ORDER.indexOf(value) > STRENGTH_ORDER.indexOf(best) ? value : best),
    "WEAK",
  );
}

function topicScoresFor(skill: string, topics: TopicScore[]): number | null {
  const rows = topics.filter((row) => textMentionsSkill(skill, row.topic));
  if (rows.length === 0) return null;
  const attempted = rows.reduce((sum, row) => sum + row.attempted, 0);
  if (attempted === 0) return null;
  return Math.round(rows.reduce((sum, row) => sum + row.score * row.attempted, 0) / attempted);
}

/**
 * One pass over the student's evidence. Every skill that appears anywhere is
 * kept, with the reason it counts, so the UI can show why.
 */
export async function buildCapabilityProfile(userId: string, collegeId: string): Promise<CapabilityProfile> {
  const windowStart = addDays(startOfDay(), -60);

  const [student, resume, attempts, careerProfile, videoTotal, completedVideos] = await Promise.all([
    prisma.student.findUnique({
      where: { userId },
      select: {
        domain: true,
        graduationYear: true,
        preferredLocation: true,
        preferredWorkMode: true,
        streakDays: true,
        avgScore30d: true,
        phone: true,
      },
    }),
    prisma.resume.findFirst({
      where: { studentId: userId, deletedAt: null },
      include: {
        skills: { orderBy: { position: "asc" } },
        projects: { orderBy: { position: "asc" } },
        certificates: { orderBy: { position: "asc" } },
        experience: { orderBy: { position: "asc" } },
        education: { orderBy: { position: "asc" } },
      },
    }),
    prisma.testAttempt.findMany({
      where: { studentId: userId, submittedAt: { not: null }, testDate: { gte: windowStart } },
      select: {
        score: true,
        total: true,
        answers: {
          select: { isCorrect: true, question: { select: { topic: { select: { name: true } } } } },
        },
      },
    }),
    prisma.studentCareerProfile.findUnique({
      where: { studentId: userId },
      select: { targetRoleIds: true, goal: true, interests: true },
    }),
    prisma.video.count({ where: { course: { collegeId } } }),
    prisma.videoProgress.findMany({
      where: { studentId: userId, completed: true, video: { course: { collegeId } } },
      select: { video: { select: { title: true, course: { select: { title: true } } } } },
    }),
  ]);

  /* ------------------------------------------------- topic mastery + average */
  const byTopic = new Map<string, { correct: number; attempted: number }>();
  let scoreSum = 0;
  let scoreCount = 0;
  for (const attempt of attempts) {
    if (attempt.score !== null && attempt.total > 0) {
      scoreSum += (attempt.score / attempt.total) * 100;
      scoreCount += 1;
    }
    for (const answer of attempt.answers) {
      const topic = answer.question.topic?.name;
      if (!topic) continue;
      const row = byTopic.get(topic) ?? { correct: 0, attempted: 0 };
      row.attempted += 1;
      if (answer.isCorrect) row.correct += 1;
      byTopic.set(topic, row);
    }
  }
  const topicMastery: TopicScore[] = [...byTopic.entries()]
    .map(([topic, row]) => ({
      topic,
      attempted: row.attempted,
      score: Math.round((row.correct / row.attempted) * 100),
    }))
    .sort((a, b) => b.attempted - a.attempted);

  const average =
    scoreCount > 0 ? Math.round((scoreSum / scoreCount) * 10) / 10 : (student?.avgScore30d ?? null);

  /* ------------------------------------------------------------- skill pool */
  const declared = resume?.skills.map((row) => row.skill) ?? [];
  const projectTexts = (resume?.projects ?? []).map((project) =>
    [project.title, project.description ?? ""].join(" "),
  );
  const certificateTexts = (resume?.certificates ?? []).map((row) =>
    [row.title, row.issuer ?? ""].join(" "),
  );
  const courseTitles = [...new Set(completedVideos.map((row) => row.video.course.title))];

  // Every skill the resume lists, plus catalogue skills found in work.
  const candidates = new Map<string, string>();
  for (const skill of declared) candidates.set(normaliseSkill(skill), skill);
  const addCandidate = (skill: string) => {
    const key = normaliseSkill(skill);
    if (key && !candidates.has(key)) candidates.set(key, skill);
  };

  // Pull catalogue skills out of projects, certificates and finished courses.
  for (const role of ROLES) {
    for (const skill of role.requiredSkills) {
      if (
        projectTexts.some((text) => textMentionsSkill(skill, text)) ||
        certificateTexts.some((text) => textMentionsSkill(skill, text)) ||
        courseTitles.some((text) => textMentionsSkill(skill, text))
      ) {
        addCandidate(skill);
      }
    }
  }

  const skills: SkillEvidence[] = [...candidates.values()]
    .map((skill) => {
      const sources: EvidenceSource[] = [];
      const levels: EvidenceStrength[] = [];

      const topicScore = topicScoresFor(skill, topicMastery);
      if (topicScore !== null) {
        const label =
          topicScore >= 70
            ? `Daily test: ${topicScore}% across related topics`
            : `Daily test: ${topicScore}% across related topics`;
        sources.push({ kind: "ASSESSMENT", label });
        levels.push(topicScore >= 70 ? "DEMONSTRATED" : topicScore >= 40 ? "SUPPORTED" : "WEAK");
      }

      for (const project of resume?.projects ?? []) {
        if (textMentionsSkill(skill, [project.title, project.description ?? ""].join(" "))) {
          sources.push({ kind: "PROJECT", label: `Project: ${project.title}` });
          levels.push("SUPPORTED");
          break;
        }
      }
      for (const certificate of resume?.certificates ?? []) {
        if (textMentionsSkill(skill, [certificate.title, certificate.issuer ?? ""].join(" "))) {
          sources.push({ kind: "CERTIFICATE", label: `Certificate: ${certificate.title}` });
          levels.push("DEMONSTRATED");
          break;
        }
      }
      for (const course of courseTitles) {
        if (textMentionsSkill(skill, course)) {
          sources.push({ kind: "COURSE", label: `Course finished: ${course}` });
          levels.push("SUPPORTED");
          break;
        }
      }
      if (declared.some((row) => skillsMatch(row, skill))) {
        sources.push({ kind: "RESUME", label: "Listed on your resume" });
        levels.push("DECLARED");
      }

      if (levels.length === 0) levels.push("DECLARED");
      return { skill, strength: strongest(levels), sources, topicScore };
    })
    .sort((a, b) => STRENGTH_ORDER.indexOf(b.strength) - STRENGTH_ORDER.indexOf(a.strength));

  const coursesByTitle = new Map<string, { completed: number; total: number }>();
  for (const row of completedVideos) {
    const title = row.video.course.title;
    const entry = coursesByTitle.get(title) ?? { completed: 0, total: 0 };
    entry.completed += 1;
    coursesByTitle.set(title, entry);
  }

  const domain = student?.domain ?? "Information Technology";

  return {
    studentId: userId,
    domain,
    domainGroup: resolveDomainGroup(domain),
    graduationYear: student?.graduationYear ?? null,
    preferredLocation: student?.preferredLocation ?? null,
    preferredWorkMode: student?.preferredWorkMode ?? null,
    skills,
    projects: (resume?.projects ?? []).map((row) => ({
      title: row.title,
      description: row.description,
      link: row.link,
    })),
    certificates: (resume?.certificates ?? []).map((row) => ({
      title: row.title,
      issuer: row.issuer,
    })),
    courses: [...coursesByTitle.entries()].map(([title, entry]) => ({
      title,
      completed: entry.completed,
      total: entry.total,
    })),
    assessment: {
      average,
      testsTaken: attempts.length,
      topicMastery: topicMastery.slice(0, 12),
    },
    resume: {
      exists: Boolean(resume),
      completeness: completenessOf(resume, student?.phone ?? null),
      updatedAt: resume?.updatedAt.toISOString() ?? null,
    },
    experienceCount: resume?.experience.length ?? 0,
    streakDays: student?.streakDays ?? 0,
    courseCompletion: videoTotal > 0 ? Math.round((completedVideos.length / videoTotal) * 100) : 0,
    targetRoleIds: careerProfile?.targetRoleIds ?? [],
    goal: careerProfile?.goal ?? null,
    interests: careerProfile?.interests ?? [],
  };
}

function completenessOf(
  resume: {
    headline: string | null;
    summary: string | null;
    education: unknown[];
    experience: unknown[];
    projects: unknown[];
    skills: unknown[];
    certificates: unknown[];
  } | null,
  phone: string | null,
): number {
  if (!resume) return 0;
  const sections = [
    Boolean(resume.headline || resume.summary),
    resume.education.length > 0,
    resume.experience.length > 0,
    resume.projects.length > 0,
    resume.skills.length > 0 || resume.certificates.length > 0,
    Boolean(phone),
  ];
  return Math.round((sections.filter(Boolean).length / sections.length) * 100);
}

export function evidenceFor(profile: CapabilityProfile, skill: string): SkillEvidence | null {
  return profile.skills.find((row) => skillsMatch(row.skill, skill)) ?? null;
}

/** Required skills split into what the student can show and what is missing. */
export function coverageOf(profile: CapabilityProfile, role: CatalogueRole): RoleCoverage {
  const matched: SkillMatchRow[] = [];
  const missing: SkillMatchRow[] = [];
  let weighted = 0;

  for (const skill of role.requiredSkills) {
    const evidence = evidenceFor(profile, skill);
    if (evidence) {
      matched.push({
        skill,
        strength: evidence.strength,
        sources: evidence.sources,
        topicScore: evidence.topicScore,
      });
      weighted += STRENGTH_WEIGHT[evidence.strength];
    } else {
      missing.push({ skill, strength: "MISSING", sources: [], topicScore: null });
    }
  }

  const total = role.requiredSkills.length || 1;
  return { matched, missing, percent: Math.round((weighted / total) * 100) };
}

export function strengthOf(profile: CapabilityProfile, skill: string): EvidenceStrength | "MISSING" {
  return evidenceFor(profile, skill)?.strength ?? "MISSING";
}

export function skillEvidenceKey(skill: string): string {
  return normaliseSkill(skill);
}
