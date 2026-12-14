import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { isSuperAdmin } from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";
import type { AdminAuditQuery } from "@/lib/validation/admin";

const PAGE_SIZE = 30;

export type AdminAuditRow = {
  id: string;
  action: string;
  outcome: string | null;
  target: string | null;
  collegeId: string | null;
  detail: string | null;
  actorEmail: string | null;
  ip: string | null;
  createdAt: string;
};

export type AdminAuditBoard = {
  rows: AdminAuditRow[];
  total: number;
  page: number;
  hasMore: boolean;
};

/**
 * Read-only view of the append-only trail.
 *
 * A college admin only sees entries that touched their college: rows written
 * with their college id, rows that target the college or one of its people, and
 * actions they or their staff performed. A change to the query string cannot
 * widen this: the scope is built from the session.
 */
export async function listAdminAudit(
  session: AdminSession,
  query: AdminAuditQuery,
): Promise<AdminAuditBoard> {
  const page = query.page ?? 1;
  const where: Prisma.AuditLogWhereInput = {};

  if (!isSuperAdmin(session.role)) {
    const collegeId = session.collegeId ?? "00000000-0000-0000-0000-000000000000";
    const [staff, students] = await Promise.all([
      prisma.collegeStaff.findMany({
        where: { collegeId },
        select: { userId: true },
        take: 2000,
      }),
      prisma.student.findMany({
        where: { collegeId },
        select: { userId: true },
        take: 2000,
      }),
    ]);
    const people = [...staff.map((row) => row.userId), ...students.map((row) => row.userId)];

    where.OR = [
      { collegeId },
      { target: collegeId },
      ...(people.length > 0
        ? [{ target: { in: people } }, { actorId: { in: people } }]
        : []),
    ];
  }

  if (query.outcome) where.outcome = query.outcome;
  if (query.q) {
    const search: Prisma.AuditLogWhereInput[] = [
      { action: { contains: query.q, mode: "insensitive" } },
      { detail: { contains: query.q, mode: "insensitive" } },
      { target: { contains: query.q, mode: "insensitive" } },
      { actor: { email: { contains: query.q, mode: "insensitive" } } },
    ];
    where.AND = [{ OR: search }];
  }

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { actor: { select: { email: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    rows: rows.map((row) => ({
      id: row.id,
      action: row.action,
      outcome: row.outcome,
      target: row.target,
      collegeId: row.collegeId,
      detail: row.detail,
      actorEmail: row.actor?.email ?? null,
      ip: row.ip,
      createdAt: row.createdAt.toISOString(),
    })),
    total,
    page,
    hasMore: page * PAGE_SIZE < total,
  };
}
