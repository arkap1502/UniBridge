import "server-only";

import { randomInt } from "node:crypto";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { securityAlert } from "@/lib/security-alerts";
import { ApiError } from "@/lib/http";
import type { PlatformDecisionInput } from "@/lib/validation/platform";

export type PlatformCollegeRow = {
  id: string;
  name: string;
  code: string | null;
  status: string;
  city: string | null;
  state: string | null;
  collegeType: string | null;
  officialEmail: string | null;
  contactPerson: string | null;
  createdAt: string;
  approvedAt: string | null;
  students: number;
  staff: number;
};

export type PlatformOverview = {
  stats: {
    colleges: number;
    pending: number;
    active: number;
    suspended: number;
    rejected: number;
    students: number;
  };
  colleges: PlatformCollegeRow[];
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** College IDs are unguessable and unique; a college never chooses its own code. */
export async function issueCollegeCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let code = "COL-";
    for (let index = 0; index < 6; index += 1) {
      code += CODE_ALPHABET[randomInt(0, CODE_ALPHABET.length)];
    }
    const clash = await prisma.college.findUnique({ where: { code }, select: { id: true } });
    if (!clash) return code;
  }
  throw new ApiError(500, "CODE_ISSUE_FAILED", "Could not issue a College ID. Try again.");
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const [colleges, studentCount] = await Promise.all([
    prisma.college.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 300,
      select: {
        id: true,
        name: true,
        code: true,
        status: true,
        city: true,
        state: true,
        collegeType: true,
        officialEmail: true,
        contactPerson: true,
        createdAt: true,
        approvedAt: true,
        _count: { select: { students: true, staff: true } },
      },
    }),
    prisma.student.count(),
  ]);

  const rows: PlatformCollegeRow[] = colleges.map((college) => ({
    id: college.id,
    name: college.name,
    code: college.code,
    status: college.status,
    city: college.city,
    state: college.state,
    collegeType: college.collegeType,
    officialEmail: college.officialEmail,
    contactPerson: college.contactPerson,
    createdAt: college.createdAt.toISOString(),
    approvedAt: college.approvedAt ? college.approvedAt.toISOString() : null,
    students: college._count.students,
    staff: college._count.staff,
  }));

  const count = (status: string) => rows.filter((row) => row.status === status).length;

  return {
    stats: {
      colleges: rows.length,
      pending: count("PENDING"),
      active: count("ACTIVE"),
      suspended: count("SUSPENDED"),
      rejected: count("REJECTED"),
      students: studentCount,
    },
    colleges: rows,
  };
}

const ALLOWED_FROM: Record<PlatformDecisionInput["decision"], string[]> = {
  APPROVE: ["PENDING", "REJECTED"],
  REJECT: ["PENDING", "ACTIVE", "SUSPENDED"],
  SUSPEND: ["ACTIVE"],
  REACTIVATE: ["SUSPENDED"],
};

export async function reviewCollege(
  actorId: string,
  collegeId: string,
  input: PlatformDecisionInput,
): Promise<{ id: string; status: string; code: string | null }> {
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    select: { id: true, name: true, status: true, code: true },
  });
  if (!college) {
    throw new ApiError(404, "COLLEGE_NOT_FOUND", "That college could not be found.");
  }
  if (!ALLOWED_FROM[input.decision].includes(college.status)) {
    throw new ApiError(
      409,
      "INVALID_TRANSITION",
      `A ${college.status.toLowerCase()} college cannot be changed this way.`,
    );
  }

  const data: {
    status: string;
    approvedAt?: Date;
    code?: string;
  } = {
    status:
      input.decision === "APPROVE"
        ? "ACTIVE"
        : input.decision === "REJECT"
          ? "REJECTED"
          : input.decision === "SUSPEND"
            ? "SUSPENDED"
            : "ACTIVE",
  };

  if (input.decision === "APPROVE") {
    data.approvedAt = new Date();
    if (!college.code) data.code = await issueCollegeCode();
  }

  const updated = await prisma.college.update({
    where: { id: college.id },
    data,
    select: { id: true, status: true, code: true },
  });

  // Freeze sessions of a suspended college so staff and students are signed out.
  if (input.decision === "SUSPEND" || input.decision === "REJECT") {
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { staff: { collegeId: college.id } },
          { student: { collegeId: college.id } },
        ],
      },
      select: { id: true },
    });
    if (users.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: users.map((user) => user.id) } } });
    }
  }

  await recordAudit({
    action: `platform.college.${input.decision.toLowerCase()}`,
    outcome: "SUCCESS",
    actorId,
    target: college.id,
    detail: input.reason ? `${college.name}: ${input.reason}` : college.name,
  });

  if (input.decision === "SUSPEND" || input.decision === "REJECT") {
    await securityAlert(
      `platform.college.${input.decision.toLowerCase()}`,
      `College ${college.name} (${college.id}) was ${input.decision.toLowerCase()} by ${actorId}.`,
    );
  }

  if (input.decision === "APPROVE" && updated.code) {
    await prisma.notification.createMany({
      data: (
        await prisma.user.findMany({
          where: { staff: { collegeId: college.id } },
          select: { id: true },
        })
      ).map((user) => ({
        userId: user.id,
        kind: "COLLEGE_APPROVED",
        title: "Your college is approved",
        body: `The College ID is ${updated.code}. Staff can now sign in.`,
        link: "/college",
      })),
    });
  }

  return updated;
}

export type AuditRow = {
  id: string;
  action: string;
  outcome: string | null;
  target: string | null;
  detail: string | null;
  actorEmail: string | null;
  createdAt: string;
};

export async function listPlatformAudit(limit = 40): Promise<AuditRow[]> {
  const rows = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
    include: { actor: { select: { email: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    outcome: row.outcome,
    target: row.target,
    detail: row.detail,
    actorEmail: row.actor?.email ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}
