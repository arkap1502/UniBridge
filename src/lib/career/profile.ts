import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ROLES } from "@/lib/career/catalogue";
import type { CareerProfileInput } from "@/lib/validation/student";

/**
 * Career goals live in their own table. Only study and career fields are kept:
 * no sensitive personal trait is stored or used by the matching services.
 */

export type CareerProfile = {
  targetRoleIds: string[];
  targetRoles: { slug: string; name: string; domain: string }[];
  goal: string | null;
  interests: string[];
  updatedAt: string | null;
};

export async function getCareerProfile(studentId: string): Promise<CareerProfile> {
  const row = await prisma.studentCareerProfile.findUnique({ where: { studentId } });
  const targetRoleIds = row?.targetRoleIds ?? [];

  return {
    targetRoleIds,
    targetRoles: targetRoleIds
      .map((slug) => ROLES.find((role) => role.slug === slug))
      .filter((role): role is (typeof ROLES)[number] => Boolean(role))
      .map((role) => ({ slug: role.slug, name: role.name, domain: role.domain })),
    goal: row?.goal ?? null,
    interests: row?.interests ?? [],
    updatedAt: row?.updatedAt.toISOString() ?? null,
  };
}

export async function saveCareerProfile(
  studentId: string,
  input: CareerProfileInput,
): Promise<CareerProfile> {
  const validSlugs = input.targetRoleIds
    ? [...new Set(input.targetRoleIds)].filter((slug) => ROLES.some((role) => role.slug === slug))
    : undefined;

  await prisma.studentCareerProfile.upsert({
    where: { studentId },
    create: {
      studentId,
      targetRoleIds: validSlugs ?? [],
      goal: input.goal ?? null,
      interests: input.interests ?? [],
    },
    update: {
      ...(validSlugs !== undefined ? { targetRoleIds: validSlugs } : {}),
      ...(input.goal !== undefined ? { goal: input.goal ?? null } : {}),
      ...(input.interests !== undefined ? { interests: input.interests } : {}),
    },
  });

  await recordAudit({
    action: "student.career.profile_saved",
    outcome: "SUCCESS",
    actorId: studentId,
    detail: Object.keys(input).join(", "),
  });

  return getCareerProfile(studentId);
}
