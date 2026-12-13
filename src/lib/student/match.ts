import { daysBetween, startOfDay } from "@/lib/student/dates";

/**
 * The one and only job match formula:
 * domain 30 + skills 25 + performance 20 + progress 15 + preferences 10.
 * Only learning and profile fields are read — personal traits never are.
 */

export type JobMatch = {
  score: number;
  eligible: boolean;
  reasons: { domain: number; skills: number; performance: number; progress: number; preferences: number };
  matchedSkills: string[];
  missingSkills: string[];
};

export type MatchContext = {
  domain: string | null;
  graduationYear: number | null;
  preferredLocation: string | null;
  preferredWorkMode: string | null;
  skills: string[];
  averageScore: number | null;
  streakDays: number;
  /** Share (0-100) of college videos the student has finished. */
  courseCompletion: number;
};

export type JobForMatch = {
  domain: string | null;
  requiredSkills: string[];
  minScore: number | null;
  graduationYear: number | null;
  location: string | null;
  workMode: string | null;
  applyBy: Date | null;
};

export const MATCH_WEIGHTS = {
  domain: 30,
  skills: 25,
  performance: 20,
  progress: 15,
  preferences: 10,
} as const;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function scoreOpportunity(
  job: JobForMatch,
  context: MatchContext,
  today = startOfDay(),
): JobMatch {
  const domain = job.domain === null ? 18 : job.domain === context.domain ? 30 : 6;

  const wanted = job.requiredSkills.map((skill) => skill.trim()).filter(Boolean);
  const matched = wanted.filter((skill) =>
    context.skills.some((owned) => owned.toLowerCase() === skill.toLowerCase()),
  );
  const missing = wanted.filter((skill) => !matched.includes(skill));
  const skills = wanted.length > 0 ? Math.round((matched.length / wanted.length) * 25) : 15;

  const averageScore = context.averageScore ?? 0;
  const performance = Math.round((clamp(averageScore, 0, 100) / 100) * 20);

  const progress =
    Math.round((clamp(context.streakDays, 0, 12) / 12) * 10) +
    Math.round((clamp(context.courseCompletion, 0, 100) / 100) * 5);

  let preferences = 0;
  if (!job.location) preferences += 5;
  else if (
    context.preferredLocation &&
    job.location.toLowerCase().includes(context.preferredLocation.toLowerCase())
  ) {
    preferences += 5;
  } else if (job.workMode === "REMOTE") {
    preferences += 5;
  }
  if (!job.workMode) preferences += 5;
  else if (job.workMode === context.preferredWorkMode) preferences += 5;
  else if (job.workMode === "REMOTE" || context.preferredWorkMode === "REMOTE") preferences += 3;

  const scoreEnough = job.minScore === null || averageScore >= job.minScore;
  const yearOk = job.graduationYear === null || context.graduationYear === job.graduationYear;
  const stillOpen = job.applyBy === null || daysBetween(today, job.applyBy) >= 0;

  return {
    score: clamp(domain + skills + performance + progress + preferences, 0, 100),
    eligible: scoreEnough && yearOk && stillOpen,
    reasons: { domain, skills, performance, progress, preferences },
    matchedSkills: matched,
    missingSkills: missing,
  };
}
