import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import {
  RESOURCE_BY_SLUG,
  ROLES,
  findRole,
  resourceForTopic,
  type CatalogueRole,
} from "@/lib/career/catalogue";
import { coverageOf, type CapabilityProfile } from "@/lib/career/capability";
import { readinessFor } from "@/lib/career/intelligence";
import type { Readiness } from "@/lib/career/readiness";

/**
 * Personalised roadmaps.
 *
 * Generation is deterministic: the target role's required skills are compared
 * with the student's evidence, and the plan only contains gaps plus the fixed
 * portfolio, interview and application stages. Regenerating archives the old
 * version and carries completed milestones forward by title, so progress is
 * never erased.
 */

export const ROADMAP_STAGES = [
  { stage: 1, title: "Current skill assessment" },
  { stage: 2, title: "Foundation" },
  { stage: 3, title: "Core technical skills" },
  { stage: 4, title: "Hands-on practice" },
  { stage: 5, title: "Portfolio and resume" },
  { stage: 6, title: "Job preparation" },
  { stage: 7, title: "Apply and track" },
] as const;

export const MILESTONE_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "NEEDS_IMPROVEMENT",
] as const;

export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

type PlannedMilestone = {
  stage: number;
  title: string;
  description: string;
  skills: string[];
  activity: string | null;
  expectedResult: string | null;
  completionCriteria: string;
  estimatedHours: number;
  resourceSlug: string | null;
};

export type MilestoneRow = {
  id: string;
  stage: number;
  stageTitle: string;
  position: number;
  title: string;
  description: string;
  skills: string[];
  activity: string | null;
  expectedResult: string | null;
  completionCriteria: string;
  estimatedHours: number | null;
  status: string;
  evidence: string | null;
  completedAt: string | null;
  resource: { slug: string; title: string; provider: string; url: string; free: boolean | null } | null;
};

export type RoadmapView = {
  id: string;
  version: number;
  horizonDays: number;
  createdAt: string;
  role: { slug: string; name: string; domain: string };
  milestones: MilestoneRow[];
  progress: {
    completed: number;
    total: number;
    percent: number;
    byStage: { stage: number; title: string; completed: number; total: number }[];
  };
  readiness: Readiness;
  versions: { version: number; createdAt: string; completed: number; total: number }[];
};

function resourceSlugFor(skill: string): string | null {
  const direct = resourceForTopic(skill);
  if (direct) return direct.slug;
  const loose = [...RESOURCE_BY_SLUG.values()].find(
    (resource) =>
      resource.topic.toLowerCase().includes(skill.toLowerCase()) ||
      skill.toLowerCase().includes(resource.topic.toLowerCase()),
  );
  return loose?.slug ?? null;
}

/** Plan is a pure function of the role and the student's evidence. */
export function planRoadmap(profile: CapabilityProfile, role: CatalogueRole): PlannedMilestone[] {
  const coverage = coverageOf(profile, role);
  const missing = coverage.missing.map((row) => row.skill);
  const demonstrated = coverage.matched
    .filter((row) => row.strength === "DEMONSTRATED" || row.strength === "SUPPORTED")
    .map((row) => row.skill);

  const foundation = missing.slice(0, 3);
  const core = missing.slice(3, 7);
  const weakestTopics = profile.assessment.topicMastery
    .filter((row) => row.score < 70)
    .slice(0, 3)
    .map((row) => `${row.topic} (${row.score}%)`);

  const plan: PlannedMilestone[] = [
    {
      stage: 1,
      title: `Baseline check for ${role.name}`,
      description: [
        `You can already show: ${demonstrated.length > 0 ? demonstrated.join(", ") : "no role skills yet"}.`,
        `You still need evidence for: ${missing.length > 0 ? missing.join(", ") : "no required skills"}.`,
        weakestTopics.length > 0
          ? `Weak assessment topics: ${weakestTopics.join(", ")}.`
          : "No weak daily-test topics in the last 60 days.",
      ].join(" "),
      skills: role.requiredSkills.slice(0, 4),
      activity: "Read the gap list and choose one item to start this week.",
      expectedResult: "A short written note of what you will do first.",
      completionCriteria: "Confirm that you reviewed the gap list.",
      estimatedHours: 1,
      resourceSlug: null,
    },
  ];

  for (const skill of foundation) {
    plan.push({
      stage: 2,
      title: `Foundation: ${skill}`,
      description: `Learn the basics of ${skill} and write down where ${role.name} work uses it.`,
      skills: [skill],
      activity: `Follow the linked resource, then write ten lines of notes and one example.`,
      expectedResult: `You can explain ${skill} in your own words.`,
      completionCriteria: `Share a note or file showing your ${skill} notes.`,
      estimatedHours: 8,
      resourceSlug: resourceSlugFor(skill),
    });
  }

  for (const skill of core) {
    plan.push({
      stage: 3,
      title: `Apply ${skill} in a small task`,
      description: `Practise ${skill} on a real, small task that you can show an employer.`,
      skills: [skill],
      activity: `Complete one exercise that uses ${skill}, and save the result.`,
      expectedResult: `A working example that uses ${skill}.`,
      completionCriteria: `Link or describe the finished ${skill} exercise.`,
      estimatedHours: 10,
      resourceSlug: resourceSlugFor(skill),
    });
  }

  for (const skill of demonstrated.slice(0, 2)) {
    plan.push({
      stage: 3,
      title: `Strengthen ${skill} with a larger task`,
      description: `You already have evidence for ${skill}. Use it in a bigger task to show depth.`,
      skills: [skill],
      activity: `Add ${skill} to a project that is larger than your current example.`,
      expectedResult: `A stronger example of ${skill} in your portfolio.`,
      completionCriteria: `Describe the bigger task and what changed.`,
      estimatedHours: 8,
      resourceSlug: resourceSlugFor(skill),
    });
  }

  role.projects.slice(0, 2).forEach((project, index) => {
    plan.push({
      stage: 4,
      title: `Build: ${project}`,
      description: `A practical build for ${role.name}. Use only legal, safe environments.`,
      skills: role.requiredSkills.slice(0, 4),
      activity: project,
      expectedResult: "A finished project you can demonstrate.",
      completionCriteria: "Share the repository or a written walkthrough.",
      estimatedHours: index === 0 ? 16 : 12,
      resourceSlug: null,
    });
  });

  const firstProject = role.projects[0] ?? `your ${role.name} project`;
  plan.push({
    stage: 5,
    title: `Publish a write-up of ${firstProject}`,
    description: "A short public write-up turns a project into evidence an employer can read.",
    skills: role.requiredSkills.slice(0, 3),
    activity: "Write 400-600 words: problem, approach, result, what you would change.",
    expectedResult: "A public link or PDF write-up.",
    completionCriteria: "Add the write-up link to your resume projects.",
    estimatedHours: 4,
    resourceSlug: null,
  });

  plan.push({
    stage: 5,
    title: `Update your resume for ${role.name}`,
    description: `Add the skills ${missing.slice(0, 4).join(", ") || "you practised"} and one new project to your resume.`,
    skills: missing.slice(0, 4),
    activity: "Edit the resume, then download the PDF and check the layout.",
    expectedResult: "A resume that names the target role and its skills.",
    completionCriteria: "Confirm the resume sections are filled and the PDF downloads.",
    estimatedHours: 3,
    resourceSlug: null,
  });

  plan.push({
    stage: 6,
    title: `Practise ${role.name} interview questions`,
    description: "Prepare short, evidence-based answers for the role's core skills.",
    skills: role.requiredSkills.slice(0, 5),
    activity: `Write answers for five questions about ${role.requiredSkills.slice(0, 3).join(", ")}.`,
    expectedResult: "Five answers with one example each.",
    completionCriteria: "Confirm you wrote and rehearsed the five answers.",
    estimatedHours: 6,
    resourceSlug: null,
  });

  plan.push({
    stage: 6,
    title: weakestTopics.length > 0 ? `Daily test: improve ${weakestTopics[0]}` : "Daily test: keep a 5-day streak",
    description:
      weakestTopics.length > 0
        ? "Your assessment data shows this topic is weak. Short daily practice is the fastest fix."
        : "Daily tests keep your performance score up and refresh your evidence.",
    skills: role.requiredSkills.slice(0, 3),
    activity: "Take the daily test on five days and note the score change.",
    expectedResult: "A visible score change or a steady streak.",
    completionCriteria: "Confirm five days of daily tests.",
    estimatedHours: 5,
    resourceSlug: null,
  });

  plan.push({
    stage: 7,
    title: "Apply to matching openings",
    description:
      "Use the jobs page, filter by your target role, and apply with your prepared resume.",
    skills: role.requiredSkills.slice(0, 3),
    activity: "Apply to at least one role that shows a match of 60% or more.",
    expectedResult: "At least one sent application, tracked under Applications.",
    completionCriteria: "Confirm the application appears in your applications list.",
    estimatedHours: 2,
    resourceSlug: null,
  });

  return plan;
}

function horizonFor(plan: PlannedMilestone[]): number {
  const hours = plan.reduce((sum, row) => sum + row.estimatedHours, 0);
  const days = Math.ceil(hours / 2); // about two focused hours a day
  if (days <= 30) return 30;
  if (days <= 60) return 60;
  if (days <= 90) return 90;
  return 180;
}

function stageTitle(stage: number): string {
  return ROADMAP_STAGES.find((row) => row.stage === stage)?.title ?? "Plan";
}

async function toView(
  roadmapId: string,
  profile: CapabilityProfile,
  role: CatalogueRole,
): Promise<RoadmapView> {
  const [roadmap, versions] = await Promise.all([
    prisma.careerRoadmap.findUnique({
      where: { id: roadmapId },
      include: { milestones: { orderBy: { position: "asc" } } },
    }),
    prisma.careerRoadmap.findMany({
      where: { studentId: profile.studentId, roleSlug: role.slug },
      orderBy: { version: "desc" },
      select: { version: true, createdAt: true, milestones: { select: { status: true } } },
    }),
  ]);
  if (!roadmap) throw new ApiError(404, "ROADMAP_NOT_FOUND", "That roadmap could not be found.");

  const progressByRole = {
    completed: roadmap.milestones.filter((row) => row.status === "COMPLETED").length,
    total: roadmap.milestones.length,
  };

  return {
    id: roadmap.id,
    version: roadmap.version,
    horizonDays: roadmap.horizonDays,
    createdAt: roadmap.createdAt.toISOString(),
    role: { slug: role.slug, name: role.name, domain: role.domain },
    milestones: roadmap.milestones.map((row) => {
      const resource = row.resourceSlug ? RESOURCE_BY_SLUG.get(row.resourceSlug) : undefined;
      return {
        id: row.id,
        stage: row.stage,
        stageTitle: stageTitle(row.stage),
        position: row.position,
        title: row.title,
        description: row.description,
        skills: row.skills,
        activity: row.activity,
        expectedResult: row.expectedResult,
        completionCriteria: row.completionCriteria ?? "",
        estimatedHours: row.estimatedHours,
        status: row.status,
        evidence: row.evidence,
        completedAt: row.completedAt?.toISOString() ?? null,
        resource: resource
          ? {
              slug: resource.slug,
              title: resource.title,
              provider: resource.provider,
              url: resource.url,
              free: resource.free,
            }
          : null,
      };
    }),
    progress: {
      completed: progressByRole.completed,
      total: progressByRole.total,
      percent:
        progressByRole.total > 0
          ? Math.round((progressByRole.completed / progressByRole.total) * 100)
          : 0,
      byStage: ROADMAP_STAGES.map((stage) => ({
        stage: stage.stage,
        title: stage.title,
        completed: roadmap.milestones.filter(
          (row) => row.stage === stage.stage && row.status === "COMPLETED",
        ).length,
        total: roadmap.milestones.filter((row) => row.stage === stage.stage).length,
      })),
    },
    readiness: readinessFor(profile, role, progressByRole),
    versions: versions.map((row) => ({
      version: row.version,
      createdAt: row.createdAt.toISOString(),
      completed: row.milestones.filter((milestone) => milestone.status === "COMPLETED").length,
      total: row.milestones.length,
    })),
  };
}

/** The active roadmap for a role, or the newest one if all are archived. */
export async function getRoadmapForRole(
  profile: CapabilityProfile,
  roleSlug: string,
): Promise<RoadmapView | null> {
  const role = findRole(roleSlug);
  if (!role) throw new ApiError(404, "ROLE_NOT_FOUND", "That career role is not in the catalogue.");

  const roadmap = await prisma.careerRoadmap.findFirst({
    where: { studentId: profile.studentId, roleSlug: role.slug, status: "ACTIVE" },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  if (!roadmap) return null;
  return toView(roadmap.id, profile, role);
}

export async function getActiveRoadmap(profile: CapabilityProfile): Promise<RoadmapView | null> {
  const roadmap = await prisma.careerRoadmap.findFirst({
    where: { studentId: profile.studentId, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    select: { id: true, roleSlug: true },
  });
  if (!roadmap) return null;
  const role = findRole(roadmap.roleSlug);
  if (!role) return null;
  return toView(roadmap.id, profile, role);
}

/**
 * Creates a new roadmap version. Completed milestones are copied forward by
 * title; the previous version stays in the database as history.
 */
export async function generateRoadmap(
  profile: CapabilityProfile,
  roleSlug: string,
): Promise<RoadmapView> {
  const role = findRole(roleSlug);
  if (!role) throw new ApiError(404, "ROLE_NOT_FOUND", "That career role is not in the catalogue.");
  if (profile.resume.completeness === 0 && profile.skills.length === 0) {
    throw new ApiError(
      409,
      "PROFILE_TOO_EMPTY",
      "Add your resume skills first. A roadmap needs something to measure.",
    );
  }

  const plan = planRoadmap(profile, role);
  const previous = await prisma.careerRoadmap.findMany({
    where: { studentId: profile.studentId, roleSlug: role.slug },
    orderBy: { version: "desc" },
    take: 1,
    select: { version: true },
  });
  const nextVersion = (previous[0]?.version ?? 0) + 1;

  const carried = await prisma.roadmapMilestone.findMany({
    where: {
      roadmap: { studentId: profile.studentId, roleSlug: role.slug },
      status: { in: ["IN_PROGRESS", "COMPLETED", "NEEDS_IMPROVEMENT"] },
    },
    select: { title: true, status: true, evidence: true, completedAt: true },
  });
  const carriedByTitle = new Map(carried.map((row) => [row.title, row]));

  const readiness = readinessFor(profile, role, { completed: 0, total: plan.length });
  const targetRoleIds = [...new Set([...profile.targetRoleIds, role.slug])].slice(0, 5);

  const created = await prisma.$transaction(async (tx) => {
    await tx.careerRoadmap.updateMany({
      where: { studentId: profile.studentId, roleSlug: role.slug, status: "ACTIVE" },
      data: { status: "ARCHIVED" },
    });

    const roadmap = await tx.careerRoadmap.create({
      data: {
        studentId: profile.studentId,
        roleSlug: role.slug,
        version: nextVersion,
        horizonDays: horizonFor(plan),
        readinessAtCreation: readiness.score,
        milestones: {
          create: plan.map((row, position) => {
            const old = carriedByTitle.get(row.title);
            return {
              stage: row.stage,
              position,
              title: row.title,
              description: row.description,
              skills: row.skills,
              activity: row.activity,
              expectedResult: row.expectedResult,
              completionCriteria: row.completionCriteria,
              estimatedHours: row.estimatedHours,
              resourceSlug: row.resourceSlug,
              status: old?.status ?? "NOT_STARTED",
              evidence: old?.evidence ?? null,
              completedAt: old?.completedAt ?? null,
            };
          }),
        },
      },
      select: { id: true },
    });

    await tx.careerReadinessSnapshot.create({
      data: {
        studentId: profile.studentId,
        roleSlug: role.slug,
        score: readiness.score,
        breakdown: readiness.components.map((component) => ({
          key: component.key,
          value: component.value,
          points: component.points,
          weight: component.weight,
        })),
      },
    });

    await tx.studentCareerProfile.upsert({
      where: { studentId: profile.studentId },
      create: { studentId: profile.studentId, targetRoleIds },
      update: { targetRoleIds },
    });

    return roadmap;
  });

  await recordAudit({
    action: "student.career.roadmap_generated",
    outcome: "SUCCESS",
    actorId: profile.studentId,
    target: created.id,
    detail: `${role.slug} v${nextVersion}, ${plan.length} milestones`,
  });

  return toView(created.id, profile, role);
}

export async function updateMilestone(
  profile: CapabilityProfile,
  milestoneId: string,
  input: { status: MilestoneStatus; evidence?: string },
): Promise<{ updated: true; status: string; progress: number }> {
  const milestone = await prisma.roadmapMilestone.findFirst({
    where: { id: milestoneId, roadmap: { studentId: profile.studentId } },
    select: {
      id: true,
      stage: true,
      title: true,
      roadmapId: true,
      roadmap: { select: { id: true, roleSlug: true, milestones: { select: { status: true } } } },
    },
  });
  if (!milestone) {
    throw new ApiError(404, "MILESTONE_NOT_FOUND", "That milestone could not be found.");
  }

  let evidence = input.evidence?.trim() || null;
  if (input.status === "COMPLETED") {
    if (!evidence && milestone.stage === 1) evidence = "Reviewed the gap list.";
    if (!evidence || evidence.length < 10) {
      throw new ApiError(
        422,
        "EVIDENCE_REQUIRED",
        "Add a short note or link as evidence before you mark this done.",
      );
    }
  }

  await prisma.roadmapMilestone.update({
    where: { id: milestone.id },
    data: {
      status: input.status,
      evidence: evidence ?? undefined,
      completedAt: input.status === "COMPLETED" ? new Date() : null,
    },
  });

  const role = findRole(milestone.roadmap.roleSlug);
  if (role && input.status === "COMPLETED") {
    const completed = milestone.roadmap.milestones.filter((row) => row.status === "COMPLETED").length + 1;
    const readiness = readinessFor(profile, role, {
      completed,
      total: milestone.roadmap.milestones.length,
    });
    await prisma.careerReadinessSnapshot.create({
      data: {
        studentId: profile.studentId,
        roleSlug: role.slug,
        score: readiness.score,
        breakdown: readiness.components.map((component) => ({
          key: component.key,
          value: component.value,
          points: component.points,
          weight: component.weight,
        })),
      },
    });
  }

  await recordAudit({
    action: "student.career.milestone_updated",
    outcome: "SUCCESS",
    actorId: profile.studentId,
    target: milestone.id,
    detail: `${milestone.title}: ${input.status}`,
  });

  const total = milestone.roadmap.milestones.length;
  const completed = milestone.roadmap.milestones.filter((row) => row.status === "COMPLETED").length + (input.status === "COMPLETED" ? 1 : 0);
  return {
    updated: true,
    status: input.status,
    progress: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}

/** Target roles a student can pick. Missing slugs are ignored. */
export async function setTargetRoles(
  studentId: string,
  slugs: string[],
): Promise<{ targetRoleIds: string[] }> {
  const valid = [...new Set(slugs)].filter((slug) => ROLES.some((role) => role.slug === slug)).slice(0, 5);
  const row = await prisma.studentCareerProfile.upsert({
    where: { studentId },
    create: { studentId, targetRoleIds: valid },
    update: { targetRoleIds: valid },
    select: { targetRoleIds: true },
  });
  await recordAudit({
    action: "student.career.target_roles_saved",
    outcome: "SUCCESS",
    actorId: studentId,
    detail: valid.join(", ") || "cleared",
  });
  return { targetRoleIds: row.targetRoleIds };
}
