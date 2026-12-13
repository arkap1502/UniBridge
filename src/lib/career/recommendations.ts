import "server-only";

import { scanJobs, type SearchJobRow } from "@/lib/student/job-search";
import { listCareerRoles, type RoleCard } from "@/lib/career/intelligence";
import { ROLES, type CatalogueRole } from "@/lib/career/catalogue";
import type { CapabilityProfile } from "@/lib/career/capability";

/**
 * Recommendation groups. Every row is derived from a real UniBridge posting or
 * a catalogue role, and each row carries the reason it is shown. Nothing is
 * invented: when a group has no rows, the UI says so.
 */

export type JobRecommendation = {
  kind: "JOB";
  job: SearchJobRow;
  reason: string;
  missingSkills: string[];
  estimate: string | null;
};

export type RoleRecommendation = {
  kind: "ROLE";
  role: RoleCard;
  reason: string;
  estimate: string | null;
};

export type RecommendationGroups = {
  best: JobRecommendation[];
  almost: JobRecommendation[];
  prepare: JobRecommendation[];
  growth: RoleRecommendation[];
  alternative: RoleRecommendation[];
  target: RoleCard | null;
  profile: CapabilityProfile;
  counts: { openJobs: number; roles: number };
};

/** A labelled planning figure, never a promise. */
export function preparationEstimate(missingSkills: number): string | null {
  if (missingSkills <= 0) return null;
  const weeks = Math.max(1, Math.ceil((missingSkills * 2 * 10) / 10));
  return `about ${weeks} week${weeks === 1 ? "" : "s"} at 10 hours a week (estimate)`;
}

function whyJob(job: SearchJobRow, mode: "best" | "almost" | "prepare"): string {
  const met = job.requiredSkills.length - job.match.missingSkills.length;
  if (mode === "best") {
    return `You meet the rules for this role. Match ${job.match.score}%: ${met} of ${
      job.requiredSkills.length || 0
    } required skills have evidence, and your scores and preferences add the rest.`;
  }
  if (mode === "almost") {
    return `You are close. Match ${job.match.score}% with ${met} of ${
      job.requiredSkills.length || 0
    } skills covered. Missing: ${job.match.missingSkills.join(", ") || "none"}.`;
  }
  return `Longer-term target. Match ${job.match.score}%. ${
    job.match.missingSkills.length
  } required skills still need evidence: ${job.match.missingSkills.slice(0, 4).join(", ")}.`;
}

function roleToCard(role: CatalogueRole, cards: Map<string, RoleCard>): RoleCard | null {
  return cards.get(role.slug) ?? null;
}

export async function getRecommendations(
  userId: string,
  collegeId: string,
): Promise<RecommendationGroups> {
  const [jobs, roleView] = await Promise.all([
    scanJobs(userId, collegeId, {}),
    listCareerRoles(userId, collegeId),
  ]);

  const profile = roleView.profile;
  const cards = new Map<string, RoleCard>(
    [...roleView.roles, ...roleView.otherDomains, ...roleView.targets].map((card) => [card.slug, card]),
  );
  const open = jobs.filter((job) => job.isOpen);

  const best: JobRecommendation[] = open
    .filter((job) => job.match.eligible && job.match.score >= 60)
    .slice(0, 4)
    .map((job) => ({
      kind: "JOB" as const,
      job,
      reason: whyJob(job, "best"),
      missingSkills: job.match.missingSkills,
      estimate: preparationEstimate(job.match.missingSkills.length),
    }));

  const almost: JobRecommendation[] = open
    .filter(
      (job) =>
        !best.some((row) => row.job.id === job.id) &&
        job.match.missingSkills.length > 0 &&
        job.match.missingSkills.length <= 3 &&
        job.match.score >= 45,
    )
    .slice(0, 4)
    .map((job) => ({
      kind: "JOB" as const,
      job,
      reason: whyJob(job, "almost"),
      missingSkills: job.match.missingSkills,
      estimate: preparationEstimate(job.match.missingSkills.length),
    }));

  const prepare: JobRecommendation[] = open
    .filter(
      (job) =>
        !best.some((row) => row.job.id === job.id) &&
        !almost.some((row) => row.job.id === job.id) &&
        (job.match.missingSkills.length > 3 || job.match.score < 45),
    )
    .slice(0, 4)
    .map((job) => ({
      kind: "JOB" as const,
      job,
      reason: whyJob(job, "prepare"),
      missingSkills: job.match.missingSkills,
      estimate: preparationEstimate(job.match.missingSkills.length),
    }));

  const inDomain = roleView.roles;
  const target = roleView.targets[0] ?? null;

  const growth: RoleRecommendation[] = inDomain
    .filter((card) => card.outlook === "STRONG" || card.outlook === "MODERATE")
    .filter((card) => !target || card.slug !== target.slug)
    .slice(0, 3)
    .map((card) => ({
      kind: "ROLE" as const,
      role: card,
      reason: `${card.outlookLabel} in ${card.source?.publisher ?? "the cited source"} (${
        card.source?.scope ?? "global"
      }). You can already show ${card.matchedSkills.length} of ${card.requiredSkills.length} required skills.`,
      estimate: preparationEstimate(card.missingSkills.length),
    }));

  const alternative: RoleRecommendation[] = roleView.otherDomains
    .filter((card) => card.readiness >= 35 || card.matchedSkills.length >= 2)
    .slice(0, 3)
    .map((card) => {
      const role = ROLES.find((row) => row.slug === card.slug);
      const stillNeeded = role?.requiredSkills.filter((skill) => card.missingSkills.includes(skill)) ?? [];
      return {
        kind: "ROLE" as const,
        role: card,
        reason: `A related path from ${card.domain}. Readiness ${card.readiness}%. Skills that carry over: ${
          card.matchedSkills.slice(0, 4).join(", ") || "none yet"
        }.`,
        estimate: preparationEstimate(stillNeeded.length),
      };
    });

  return {
    best,
    almost,
    prepare,
    growth,
    alternative,
    target,
    profile,
    counts: { openJobs: open.length, roles: roleView.roles.length },
  };
}

export { roleToCard };
