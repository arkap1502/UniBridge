import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { addDays, startOfDay } from "@/lib/student/dates";
import {
  DOMAIN_GROUPS,
  OUTLOOK_LABEL,
  ROLES,
  SOURCE_BY_KEY,
  normaliseSkill,
  resolveDomainGroup,
  rolesInDomain,
  skillsMatch,
  textMentionsSkill,
  type CatalogueRole,
  type DomainGroup,
} from "@/lib/career/catalogue";
import {
  buildCapabilityProfile,
  coverageOf,
  type CapabilityProfile,
} from "@/lib/career/capability";
import { calculateReadiness, type Readiness } from "@/lib/career/readiness";

/**
 * Career intelligence. Present demand is counted from real open UniBridge
 * postings. The future outlook is the catalogue's cited sentence, shown with
 * its source, scope and date. Nothing here fabricates a percentage.
 */

type OpenRole = {
  id: string;
  title: string;
  employerName: string;
  companyId: string | null;
  domain: string | null;
  location: string | null;
  workMode: string | null;
  requiredSkills: string[];
  createdAt: Date;
};

export type RoleDemand = {
  openRoles: number;
  samples: { id: string; title: string; employerName: string }[];
  /** Postings older than 30 days are counted separately, so freshness is visible. */
  recentRoles: number;
};

export type RoleCard = {
  slug: string;
  name: string;
  domain: string;
  summary: string;
  entryPath: string | null;
  requiredSkills: string[];
  outlook: string;
  outlookLabel: string;
  outlookNote: string;
  outlookHorizon: string | null;
  source: { name: string; publisher: string; url: string; publishedAt: string | null; scope: string } | null;
  demand: RoleDemand;
  coveragePercent: number;
  matchedSkills: string[];
  missingSkills: string[];
  readiness: number;
  isTarget: boolean;
  relatedRoles: string[];
};

export type RoadmapCounts = { completed: number; total: number };

function sourceOf(role: CatalogueRole) {
  const source = SOURCE_BY_KEY.get(role.source);
  if (!source) return null;
  return {
    name: source.name,
    publisher: source.publisher,
    url: source.url,
    publishedAt: source.publishedAt,
    scope: source.scope,
  };
}

function demandFor(role: CatalogueRole, jobs: OpenRole[], recentSince: Date): RoleDemand {
  const roleWords = role.name.toLowerCase().split(/\s+/).filter((word) => word.length > 3);
  const matched = jobs.filter((job) => {
    if (job.title.toLowerCase().includes(role.name.toLowerCase())) return true;
    if (roleWords.length > 0 && roleWords.every((word) => job.title.toLowerCase().includes(word))) return true;
    const skillHits = role.requiredSkills.filter((skill) =>
      job.requiredSkills.some((required) => skillsMatch(required, skill)),
    ).length;
    return skillHits >= 2;
  });

  return {
    openRoles: matched.length,
    recentRoles: matched.filter((job) => job.createdAt >= recentSince).length,
    samples: matched.slice(0, 3).map((job) => ({
      id: job.id,
      title: job.title,
      employerName: job.employerName,
    })),
  };
}

export function readinessFor(
  profile: CapabilityProfile,
  role: CatalogueRole,
  roadmap: RoadmapCounts,
): Readiness {
  const coverage = coverageOf(profile, role);
  const projectText = profile.projects.map((project) =>
    [project.title, project.description ?? ""].join(" "),
  );
  const relevantProjectCount = projectText.filter((text) =>
    role.requiredSkills.some((skill) => textMentionsSkill(skill, text)),
  ).length;

  return calculateReadiness({
    requiredSkills: role.requiredSkills,
    matchedSkills: coverage.matched.map((row) => ({
      skill: row.skill,
      strength: row.strength === "MISSING" ? "WEAK" : row.strength,
    })),
    projectCount: profile.projects.length,
    relevantProjectCount,
    assessmentAverage: profile.assessment.average,
    resumeCompleteness: profile.resume.completeness,
    certificateCount: profile.certificates.length,
    roadmapCompleted: roadmap.completed,
    roadmapTotal: roadmap.total,
  });
}

async function loadContext(userId: string, collegeId: string) {
  const recentSince = addDays(startOfDay(), -30);
  const [profile, jobs, roadmaps] = await Promise.all([
    buildCapabilityProfile(userId, collegeId),
    prisma.opportunity.findMany({
      where: {
        collegeId,
        isOpen: true,
        OR: [{ applyBy: null }, { applyBy: { gte: startOfDay() } }],
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        title: true,
        employerName: true,
        companyId: true,
        domain: true,
        location: true,
        workMode: true,
        requiredSkills: true,
        createdAt: true,
      },
    }),
    prisma.careerRoadmap.findMany({
      where: { studentId: userId },
      orderBy: { createdAt: "desc" },
      select: { roleSlug: true, status: true, milestones: { select: { status: true } } },
    }),
  ]);

  const roadmapCounts = new Map<string, RoadmapCounts>();
  for (const roadmap of roadmaps) {
    const completed = roadmap.milestones.filter((row) => row.status === "COMPLETED").length;
    const existing = roadmapCounts.get(roadmap.roleSlug);
    if (roadmap.status === "ACTIVE" || !existing) {
      roadmapCounts.set(roadmap.roleSlug, { completed, total: roadmap.milestones.length });
    }
  }

  return { profile, jobs, roadmapCounts, recentSince };
}

function toCard(
  role: CatalogueRole,
  profile: CapabilityProfile,
  jobs: OpenRole[],
  recentSince: Date,
  roadmap: RoadmapCounts,
): RoleCard {
  const coverage = coverageOf(profile, role);
  return {
    slug: role.slug,
    name: role.name,
    domain: role.domain,
    summary: role.summary,
    entryPath: role.entryPath,
    requiredSkills: role.requiredSkills,
    outlook: role.futureOutlook,
    outlookLabel: OUTLOOK_LABEL[role.futureOutlook],
    outlookNote: role.outlookNote,
    outlookHorizon: role.outlookHorizon,
    source: sourceOf(role),
    demand: demandFor(role, jobs, recentSince),
    coveragePercent: coverage.percent,
    matchedSkills: coverage.matched.map((row) => row.skill),
    missingSkills: coverage.missing.map((row) => row.skill),
    readiness: readinessFor(profile, role, roadmap).score,
    isTarget: false,
    relatedRoles: role.relatedRoles,
  };
}

export type CareerRolesView = {
  domainGroup: DomainGroup;
  groups: { group: DomainGroup; count: number }[];
  roles: RoleCard[];
  otherDomains: RoleCard[];
  /** Chosen targets, even when they belong to another domain. */
  targets: RoleCard[];
  profile: CapabilityProfile;
};

/** Every role in the student's domain family, best evidence first. */
export async function listCareerRoles(
  userId: string,
  collegeId: string,
  requestedDomain?: string,
): Promise<CareerRolesView> {
  const { profile, jobs, roadmapCounts, recentSince } = await loadContext(userId, collegeId);
  const domainGroup = requestedDomain
    ? resolveDomainGroup(requestedDomain)
    : profile.domainGroup;

  const targetIds = new Set(profile.targetRoleIds);
  const build = (role: CatalogueRole) => {
    const card = toCard(role, profile, jobs, recentSince, roadmapCounts.get(role.slug) ?? { completed: 0, total: 0 });
    return { ...card, isTarget: targetIds.has(role.slug) };
  };

  const roles = rolesInDomain(domainGroup).map(build);
  roles.sort((a, b) => b.readiness - a.readiness);

  // A target can sit in any domain, so resolve it from the full catalogue.
  const targets = profile.targetRoleIds
    .map((slug) => ROLES.find((role) => role.slug === slug))
    .filter((role): role is CatalogueRole => Boolean(role))
    .map(build);

  const otherDomains = ROLES.filter((role) => role.domain !== domainGroup)
    .map(build)
    .sort((a, b) => b.readiness - a.readiness)
    .filter((card) => !targets.some((target) => target.slug === card.slug))
    .slice(0, 6);

  return {
    domainGroup,
    groups: DOMAIN_GROUPS.map((group) => ({
      group,
      count: ROLES.filter((role) => role.domain === group).length,
    })),
    roles,
    otherDomains,
    targets,
    profile,
  };
}

export type CareerRoleDetail = RoleCard & {
  softSkills: string[];
  tools: string[];
  certifications: string[];
  projects: string[];
  education: string;
  readinessDetail: Readiness;
  coverage: {
    skill: string;
    strength: string;
    sources: { kind: string; label: string }[];
  }[];
  related: { slug: string; name: string; readiness: number }[];
};

export async function getCareerRoleDetail(
  userId: string,
  collegeId: string,
  slug: string,
): Promise<CareerRoleDetail> {
  const { profile, jobs, roadmapCounts, recentSince } = await loadContext(userId, collegeId);
  const role = ROLES.find((row) => row.slug === slug);
  if (!role) {
    throw new ApiError(404, "ROLE_NOT_FOUND", "That career role is not in the catalogue.");
  }

  const roadmap = roadmapCounts.get(role.slug) ?? { completed: 0, total: 0 };
  const card = toCard(role, profile, jobs, recentSince, roadmap);
  const coverage = coverageOf(profile, role);

  return {
    ...card,
    isTarget: profile.targetRoleIds.includes(role.slug),
    softSkills: role.softSkills,
    tools: role.tools,
    certifications: role.certifications,
    projects: role.projects,
    education: role.education,
    readinessDetail: readinessFor(profile, role, roadmap),
    coverage: [...coverage.matched, ...coverage.missing].map((row) => ({
      skill: row.skill,
      strength: row.strength,
      sources: row.sources,
    })),
    related: role.relatedRoles
      .map((relatedSlug) => ROLES.find((row) => row.slug === relatedSlug))
      .filter((row): row is CatalogueRole => Boolean(row))
      .map((row) => ({
        slug: row.slug,
        name: row.name,
        readiness: readinessFor(profile, row, roadmapCounts.get(row.slug) ?? { completed: 0, total: 0 }).score,
      })),
  };
}

export type SkillGapRow = {
  skill: string;
  strength: string;
  sources: { kind: string; label: string }[];
  askedByRoles: string[];
  topicsToPractise: string[];
};

export type CareerInsights = {
  domainGroup: DomainGroup;
  profile: CapabilityProfile;
  /** Skills the student has evidence for, strongest first. */
  strengths: SkillGapRow[];
  gaps: SkillGapRow[];
  /** Skills asked for by the most roles in this domain. */
  mostRequested: { skill: string; roles: number; hasEvidence: boolean }[];
  sources: {
    key: string;
    name: string;
    publisher: string;
    url: string;
    publishedAt: string | null;
    scope: string;
    note: string;
  }[];
  demand: {
    role: string;
    slug: string;
    openRoles: number;
    recentRoles: number;
    outlook: string;
    readiness: number;
  }[];
  freshness: { measuredAt: string; window: string };
};

export async function getCareerInsights(
  userId: string,
  collegeId: string,
  requestedDomain?: string,
): Promise<CareerInsights> {
  const { profile, jobs, roadmapCounts, recentSince } = await loadContext(userId, collegeId);
  const domainGroup = requestedDomain ? resolveDomainGroup(requestedDomain) : profile.domainGroup;
  const domainRoles = rolesInDomain(domainGroup);
  const requiredCount = new Map<string, string[]>();

  for (const role of domainRoles) {
    for (const skill of role.requiredSkills) {
      const key = normaliseSkill(skill);
      const list = requiredCount.get(key) ?? [];
      list.push(role.name);
      requiredCount.set(key, list);
    }
  }

  const evidenceRows = profile.skills.map<SkillGapRow>((row) => ({
    skill: row.skill,
    strength: row.strength,
    sources: row.sources,
    askedByRoles: domainRoles
      .filter((role) => role.requiredSkills.some((skill) => skillsMatch(skill, row.skill)))
      .map((role) => role.name),
    topicsToPractise: profile.assessment.topicMastery
      .filter((topic) => textMentionsSkill(row.skill, topic.topic) && topic.score < 70)
      .map((topic) => `${topic.topic} (${topic.score}%)`),
  }));

  const demonstrated = evidenceRows
    .filter((row) => row.strength === "DEMONSTRATED" || row.strength === "SUPPORTED")
    .sort((a, b) => b.askedByRoles.length - a.askedByRoles.length)
    .slice(0, 10);

  const gaps: SkillGapRow[] = [...requiredCount.entries()]
    .filter(([, roles]) => roles.length > 0)
    .filter(([key]) => !profile.skills.some((row) => normaliseSkill(row.skill) === key))
    .map(([key, roles]) => ({
      skill: key,
      strength: "MISSING",
      sources: [],
      askedByRoles: roles,
      topicsToPractise: profile.assessment.topicMastery
        .filter((topic) => textMentionsSkill(key, topic.topic))
        .map((topic) => `${topic.topic} (${topic.score}%)`),
    }))
    .sort((a, b) => b.askedByRoles.length - a.askedByRoles.length)
    .slice(0, 12);

  return {
    domainGroup,
    profile,
    strengths: demonstrated,
    gaps,
    mostRequested: [...requiredCount.entries()]
      .map(([skill, roles]) => ({
        skill,
        roles: roles.length,
        hasEvidence: profile.skills.some((row) => normaliseSkill(row.skill) === skill),
      }))
      .sort((a, b) => b.roles - a.roles)
      .slice(0, 12),
    sources: [...SOURCE_BY_KEY.values()].map((source) => ({
      key: source.key,
      name: source.name,
      publisher: source.publisher,
      url: source.url,
      publishedAt: source.publishedAt,
      scope: source.scope,
      note: source.note,
    })),
    demand: domainRoles.map((role) => {
      const demand = demandFor(role, jobs, recentSince);
      return {
        role: role.name,
        slug: role.slug,
        openRoles: demand.openRoles,
        recentRoles: demand.recentRoles,
        outlook: OUTLOOK_LABEL[role.futureOutlook],
        readiness: readinessFor(profile, role, roadmapCounts.get(role.slug) ?? { completed: 0, total: 0 }).score,
      };
    }),
    freshness: {
      measuredAt: new Date().toISOString(),
      window: "Open roles at your college, refreshed on every page load. Outlook sources are static and dated.",
    },
  };
}
