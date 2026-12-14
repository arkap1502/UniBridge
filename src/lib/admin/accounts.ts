import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { recordAudit } from "@/lib/auth/audit";
import { securityAlert } from "@/lib/security-alerts";
import {
  accountActionBlock,
  canAssignRole,
  isSuperAdmin,
  SUPER_ADMIN_ROLE,
  type AdminTarget,
} from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";
import type { AdminAccountQuery, AdminAccountUpdateInput } from "@/lib/validation/admin";

const PAGE_SIZE = 25;

export type AdminAccountRow = {
  userId: string;
  email: string;
  fullName: string;
  memberId: string | null;
  role: string;
  status: string;
  isStudent: boolean;
  collegeId: string | null;
  collegeName: string | null;
  emailVerified: boolean;
  mfaEnabled: boolean;
  verifiedByCollege: boolean | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export type AdminAccountBoard = {
  rows: AdminAccountRow[];
  summary: { total: number; active: number; suspended: number; pending: number };
  page: number;
  hasMore: boolean;
};

function scopeWhere(session: AdminSession): Prisma.UserWhereInput {
  if (isSuperAdmin(session.role)) return {};
  const collegeId = session.collegeId ?? "00000000-0000-0000-0000-000000000000";
  return {
    OR: [{ student: { collegeId } }, { staff: { collegeId } }],
  };
}

/**
 * Student and staff directory. The college id for a college admin is taken from
 * the verified session, so a crafted `collegeId` parameter is ignored.
 */
export async function listAdminAccounts(
  session: AdminSession,
  query: AdminAccountQuery,
): Promise<AdminAccountBoard> {
  const page = query.page ?? 1;
  const filters: Prisma.UserWhereInput[] = [
    { deletedAt: null },
    scopeWhere(session),
  ];

  if (query.role) filters.push({ role: query.role });
  if (query.status) filters.push({ status: query.status });
  if (isSuperAdmin(session.role) && query.collegeId) {
    filters.push({
      OR: [{ student: { collegeId: query.collegeId } }, { staff: { collegeId: query.collegeId } }],
    });
  }
  if (query.q) {
    filters.push({
      OR: [
        { email: { contains: query.q, mode: "insensitive" } },
        { student: { fullName: { contains: query.q, mode: "insensitive" } } },
        { student: { rollNumber: { contains: query.q, mode: "insensitive" } } },
        { staff: { fullName: { contains: query.q, mode: "insensitive" } } },
        { staff: { staffId: { contains: query.q, mode: "insensitive" } } },
      ],
    });
  }

  const where: Prisma.UserWhereInput = { AND: filters };

  const [users, total, byStatus] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
        totpEnabledAt: true,
        student: {
          select: {
            fullName: true,
            rollNumber: true,
            collegeId: true,
            collegeApproved: true,
            college: { select: { name: true } },
          },
        },
        staff: {
          select: {
            fullName: true,
            staffId: true,
            collegeId: true,
            college: { select: { name: true } },
          },
        },
      },
    }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ["status"], _count: { _all: true }, where }),
  ]);

  const count = (status: string) =>
    byStatus.find((row) => row.status === status)?._count._all ?? 0;

  return {
    rows: users.map((user) => ({
      userId: user.id,
      email: user.email,
      fullName: user.student?.fullName ?? user.staff?.fullName ?? "—",
      memberId: user.student?.rollNumber ?? user.staff?.staffId ?? null,
      role: user.role,
      status: user.status,
      isStudent: user.role === "STUDENT",
      collegeId: user.student?.collegeId ?? user.staff?.collegeId ?? null,
      collegeName: user.student?.college.name ?? user.staff?.college.name ?? null,
      emailVerified: user.emailVerifiedAt !== null,
      mfaEnabled: user.totpEnabledAt !== null,
      verifiedByCollege: user.student ? user.student.collegeApproved : null,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    })),
    summary: {
      total: byStatus.reduce((sum, row) => sum + row._count._all, 0),
      active: count("ACTIVE"),
      suspended: count("SUSPENDED"),
      pending: count("PENDING"),
    },
    page,
    hasMore: page * PAGE_SIZE < total,
  };
}

export type AdminAccountDetail = AdminAccountRow & {
  designation: string | null;
  department: string | null;
  course: string | null;
  graduationYear: number | null;
  activeSessions: number;
  trustedDevices: number;
  recentActivity: {
    id: string;
    action: string;
    outcome: string | null;
    createdAt: string;
  }[];
  /** Fields a client must never receive. Kept explicit as a type note. */
};

export async function getAdminAccount(
  session: AdminSession,
  userId: string,
): Promise<AdminAccountDetail> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      lastLoginAt: true,
      createdAt: true,
      totpEnabledAt: true,
      student: {
        select: {
          fullName: true,
          rollNumber: true,
          collegeId: true,
          collegeApproved: true,
          department: true,
          course: true,
          graduationYear: true,
          college: { select: { name: true } },
        },
      },
      staff: {
        select: {
          fullName: true,
          staffId: true,
          collegeId: true,
          designation: true,
          college: { select: { name: true } },
        },
      },
      sessions: { where: { expiresAt: { gt: new Date() } }, select: { id: true } },
      trustedDevices: {
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true },
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, action: true, outcome: true, createdAt: true },
      },
    },
  });
  if (!user) {
    throw new ApiError(404, "ACCOUNT_NOT_FOUND", "That account could not be found.");
  }

  const target: AdminTarget = {
    userId: user.id,
    role: user.role,
    collegeId: user.student?.collegeId ?? user.staff?.collegeId ?? null,
    isStudent: user.student !== null,
  };
  // Read access follows the same isolation rule as a write.
  if (!isSuperAdmin(session.role) && target.collegeId !== session.collegeId) {
    throw new ApiError(404, "ACCOUNT_NOT_FOUND", "That account could not be found.");
  }

  return {
    userId: user.id,
    email: user.email,
    fullName: user.student?.fullName ?? user.staff?.fullName ?? "—",
    memberId: user.student?.rollNumber ?? user.staff?.staffId ?? null,
    role: user.role,
    status: user.status,
    isStudent: user.student !== null,
    collegeId: target.collegeId,
    collegeName: user.student?.college.name ?? user.staff?.college.name ?? null,
    emailVerified: user.emailVerifiedAt !== null,
    mfaEnabled: user.totpEnabledAt !== null,
    verifiedByCollege: user.student ? user.student.collegeApproved : null,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    designation: user.staff?.designation ?? null,
    department: user.student?.department ?? null,
    course: user.student?.course ?? null,
    graduationYear: user.student?.graduationYear ?? null,
    activeSessions: user.sessions.length,
    trustedDevices: user.trustedDevices.length,
    recentActivity: user.auditLogs.map((row) => ({
      id: row.id,
      action: row.action,
      outcome: row.outcome,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

async function countActiveSuperAdmins(): Promise<number> {
  return prisma.user.count({
    where: { role: SUPER_ADMIN_ROLE, status: "ACTIVE", deletedAt: null },
  });
}

async function countCollegeAdmins(collegeId: string): Promise<number> {
  return prisma.user.count({
    where: { role: "COLLEGE_ADMIN", status: "ACTIVE", staff: { collegeId } },
  });
}

/**
 * Suspends or reactivates an account, changes a staff role, or corrects a
 * Student ID. Every branch re-checks scope on the server and writes an audit
 * row with the college it touched.
 */
export async function updateAdminAccount(
  session: AdminSession,
  userId: string,
  input: AdminAccountUpdateInput,
): Promise<{ userId: string; status: string; role: string; rollNumber: string | null }> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      student: { select: { userId: true, collegeId: true, rollNumber: true } },
      staff: { select: { staffId: true, collegeId: true, college: { select: { name: true } } } },
    },
  });
  if (!user) {
    throw new ApiError(404, "ACCOUNT_NOT_FOUND", "That account could not be found.");
  }

  const target: AdminTarget = {
    userId: user.id,
    role: user.role,
    collegeId: user.student?.collegeId ?? user.staff?.collegeId ?? null,
    isStudent: user.student !== null,
  };

  if (input.status) {
    const action = input.status === "SUSPENDED" ? "SUSPEND" : "REACTIVATE";
    const blocked = accountActionBlock(session, target, action);
    if (blocked) throw new ApiError(403, "NOT_ALLOWED", blocked);

    // Never remove the last way into a college or the platform.
    if (input.status === "SUSPENDED") {
      if (target.role === SUPER_ADMIN_ROLE && (await countActiveSuperAdmins()) <= 1) {
        throw new ApiError(409, "LAST_SUPER_ADMIN", "Keep at least one active super admin.");
      }
      if (
        target.role === "COLLEGE_ADMIN" &&
        target.collegeId &&
        (await countCollegeAdmins(target.collegeId)) <= 1
      ) {
        throw new ApiError(409, "LAST_ADMIN", "Add another college admin before suspending this one.");
      }
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { status: input.status } }),
      ...(input.status === "SUSPENDED"
        ? [
            prisma.session.deleteMany({ where: { userId: user.id } }),
            prisma.trustedDevice.updateMany({
              where: { userId: user.id, revokedAt: null },
              data: { revokedAt: new Date() },
            }),
          ]
        : []),
    ]);

    await recordAudit({
      action: input.status === "SUSPENDED" ? "admin.account.suspended" : "admin.account.reactivated",
      outcome: "SUCCESS",
      actorId: session.userId,
      target: user.id,
      collegeId: target.collegeId,
      detail: input.reason ?? null,
    });
    if (input.status === "SUSPENDED") {
      await securityAlert(
        "admin.account.suspended",
        `Account ${user.id} (${user.role}) was suspended by ${session.userId}.`,
      );
    }
  }

  if (input.role) {
    const blocked = accountActionBlock(session, target, "CHANGE_ROLE");
    if (blocked) throw new ApiError(403, "NOT_ALLOWED", blocked);
    if (target.isStudent) {
      throw new ApiError(409, "STUDENT_ROLE", "A student account cannot hold a staff role.");
    }
    if (!canAssignRole(session.role, input.role)) {
      throw new ApiError(403, "ROLE_NOT_ALLOWED", "You cannot assign that role.");
    }
    if (user.role === input.role) {
      throw new ApiError(409, "NO_CHANGE", "That role is already set.");
    }
    if (
      user.role === "COLLEGE_ADMIN" &&
      target.collegeId &&
      (await countCollegeAdmins(target.collegeId)) <= 1
    ) {
      throw new ApiError(409, "LAST_ADMIN", "Add another college admin before changing this role.");
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { role: input.role } }),
      // A privilege change ends the current sessions so the new role is never
      // mixed with a cookie issued under the old one.
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);

    await recordAudit({
      action: "admin.role.changed",
      outcome: "SUCCESS",
      actorId: session.userId,
      target: user.id,
      collegeId: target.collegeId,
      detail: `${user.role} -> ${input.role}`,
    });
    await securityAlert(
      "admin.role.changed",
      `Account ${user.id} moved from ${user.role} to ${input.role} by ${session.userId}.`,
    );
  }

  if (input.rollNumber) {
    const blocked = accountActionBlock(session, target, "EDIT_STUDENT_ID");
    if (blocked) throw new ApiError(403, "NOT_ALLOWED", blocked);
    if (!user.student || !target.collegeId) {
      throw new ApiError(409, "NOT_A_STUDENT", "Only a student has a Student ID.");
    }
    if (input.rollNumber === user.student.rollNumber) {
      throw new ApiError(409, "NO_CHANGE", "That Student ID is already set.");
    }
    const clash = await prisma.student.findFirst({
      where: {
        collegeId: target.collegeId,
        rollNumber: input.rollNumber,
        userId: { not: user.id },
      },
      select: { userId: true },
    });
    if (clash) {
      throw new ApiError(409, "STUDENT_ID_IN_USE", "That Student ID is already used in this college.");
    }

    await prisma.student.update({
      where: { userId: user.id },
      data: { rollNumber: input.rollNumber },
    });

    await recordAudit({
      action: "admin.student_id.changed",
      outcome: "SUCCESS",
      actorId: session.userId,
      target: user.id,
      collegeId: target.collegeId,
      detail: `${user.student.rollNumber} -> ${input.rollNumber}`,
    });
  }

  const updated = await prisma.user.findUnique({
    where: { id: user.id },
    select: { status: true, role: true, student: { select: { rollNumber: true } } },
  });

  return {
    userId: user.id,
    status: updated?.status ?? user.status,
    role: updated?.role ?? user.role,
    rollNumber: updated?.student?.rollNumber ?? null,
  };
}
