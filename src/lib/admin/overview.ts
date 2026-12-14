import "server-only";

import { prisma } from "@/lib/db";
import { isSuperAdmin, type AdminActor } from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";

export type TrendPoint = { day: string; colleges: number; students: number; staff: number };

export type AdminAlert = {
  id: string;
  action: string;
  detail: string | null;
  outcome: string | null;
  actorEmail: string | null;
  createdAt: string;
};

export type PendingCollege = {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  contactPerson: string | null;
  officialEmail: string | null;
  createdAt: string;
};

export type SuperOverview = {
  kind: "SUPER";
  cards: { label: string; value: string; hint: string; tone: "teal" | "amber" | "blue" | "ink" }[];
  trend: TrendPoint[];
  alerts: AdminAlert[];
  actions: AdminAlert[];
  pending: PendingCollege[];
};

export type CollegeOverview = {
  kind: "COLLEGE";
  college: { name: string; code: string | null; status: string; city: string | null };
  cards: { label: string; value: string; hint: string; tone: "teal" | "amber" | "blue" | "ink" }[];
  trend: TrendPoint[];
  alerts: AdminAlert[];
  actions: AdminAlert[];
  pending: { userId: string; fullName: string; rollNumber: string; createdAt: string }[];
};

export type AdminOverview = SuperOverview | CollegeOverview;

const TREND_DAYS = 14;

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function emptyTrend(): Map<string, TrendPoint> {
  const points = new Map<string, TrendPoint>();
  const today = startOfDay(new Date());
  for (let index = TREND_DAYS - 1; index >= 0; index -= 1) {
    const day = new Date(today.getTime() - index * 86_400_000);
    points.set(dayKey(day), { day: dayKey(day), colleges: 0, students: 0, staff: 0 });
  }
  return points;
}

function toAlerts(
  rows: {
    id: string;
    action: string;
    detail: string | null;
    outcome: string | null;
    createdAt: Date;
    actor: { email: string } | null;
  }[],
): AdminAlert[] {
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    detail: row.detail,
    outcome: row.outcome,
    actorEmail: row.actor?.email ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

const SECURITY_ACTIONS = [
  "admin.login.failed",
  "admin.login.rate_limited",
  "admin.login.brute_force",
  "admin.mfa.failed",
  "admin.mfa.rate_limited",
  "admin.device.revoked",
  "auth.mfa.failed",
  "auth.login.brute_force",
  "platform.college.suspend",
  "platform.college.reject",
  "college.staff.role_changed",
  "admin.account.suspended",
  "admin.role.changed",
];

/** Every figure is a live database count. Nothing here is a placeholder. */
export async function getAdminOverview(session: AdminSession): Promise<AdminOverview> {
  const since = startOfDay(new Date(Date.now() - (TREND_DAYS - 1) * 86_400_000));

  if (isSuperAdmin(session.role)) {
    const [byStatus, students, staff, usersByStatus, colleges, alerts, actions, pending] =
      await Promise.all([
        prisma.college.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.student.count(),
        prisma.collegeStaff.count(),
        prisma.user.groupBy({ by: ["status"], _count: { _all: true }, where: { deletedAt: null } }),
        prisma.college.findMany({
          where: { createdAt: { gte: since } },
          select: { createdAt: true },
          take: 5000,
        }),
        prisma.auditLog.findMany({
          where: { action: { in: SECURITY_ACTIONS } },
          orderBy: { createdAt: "desc" },
          take: 6,
          include: { actor: { select: { email: true } } },
        }),
        prisma.auditLog.findMany({
          where: {
            OR: [
              { action: { startsWith: "admin." } },
              { action: { startsWith: "platform." } },
              { action: { startsWith: "college." } },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 8,
          include: { actor: { select: { email: true } } },
        }),
        prisma.college.findMany({
          where: { status: "PENDING" },
          orderBy: { createdAt: "asc" },
          take: 5,
          select: {
            id: true,
            name: true,
            city: true,
            state: true,
            contactPerson: true,
            officialEmail: true,
            createdAt: true,
          },
        }),
      ]);

    const studentTrend = await prisma.student.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
      take: 10_000,
    });
    const staffTrend = await prisma.collegeStaff.findMany({
      where: { user: { createdAt: { gte: since } } },
      select: { user: { select: { createdAt: true } } },
      take: 10_000,
    });

    const statusCount = (status: string) =>
      byStatus.find((row) => row.status === status)?._count._all ?? 0;
    const userCount = (status: string) =>
      usersByStatus.find((row) => row.status === status)?._count._all ?? 0;

    const trendMap = emptyTrend();
    for (const row of colleges) {
      const point = trendMap.get(dayKey(row.createdAt));
      if (point) point.colleges += 1;
    }
    for (const row of studentTrend) {
      const point = trendMap.get(dayKey(row.createdAt));
      if (point) point.students += 1;
    }
    for (const row of staffTrend) {
      const point = trendMap.get(dayKey(row.user.createdAt));
      if (point) point.staff += 1;
    }

    return {
      kind: "SUPER",
      cards: [
        {
          label: "Registered colleges",
          value: String(byStatus.reduce((sum, row) => sum + row._count._all, 0)),
          hint: `${statusCount("ACTIVE")} active`,
          tone: "teal",
        },
        {
          label: "Pending approval",
          value: String(statusCount("PENDING")),
          hint: "Waiting for a decision",
          tone: "amber",
        },
        { label: "Students", value: String(students), hint: "Across every college", tone: "blue" },
        { label: "Staff", value: String(staff), hint: "College staff accounts", tone: "ink" },
        {
          label: "Active accounts",
          value: String(userCount("ACTIVE")),
          hint: `${userCount("SUSPENDED")} suspended`,
          tone: "teal",
        },
      ],
      trend: [...trendMap.values()],
      alerts: toAlerts(alerts),
      actions: toAlerts(actions),
      pending: pending.map((row) => ({
        id: row.id,
        name: row.name,
        city: row.city,
        state: row.state,
        contactPerson: row.contactPerson,
        officialEmail: row.officialEmail,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  const collegeId = session.collegeId;
  if (!collegeId) {
    // A college admin always carries a college; this is unreachable through the
    // guards, and is reported rather than quietly showing platform figures.
    throw new Error("A college admin session has no college.");
  }

  const memberWhere = {
    OR: [{ staff: { collegeId } }, { student: { collegeId } }],
  };

  const [
    college,
    students,
    approvedStudents,
    pendingStudents,
    staff,
    suspendedAccounts,
    collegeAlerts,
    collegeActions,
    pendingList,
    studentTrend,
  ] = await Promise.all([
    prisma.college.findUnique({
      where: { id: collegeId },
      select: { name: true, code: true, status: true, city: true },
    }),
    prisma.student.count({ where: { collegeId } }),
    prisma.student.count({ where: { collegeId, collegeApproved: true } }),
    prisma.student.count({ where: { collegeId, collegeApproved: false } }),
    prisma.collegeStaff.count({ where: { collegeId } }),
    prisma.user.count({ where: { ...memberWhere, status: "SUSPENDED", deletedAt: null } }),
    prisma.auditLog.findMany({
      where: { action: { in: SECURITY_ACTIONS }, collegeId },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { actor: { select: { email: true } } },
    }),
    prisma.auditLog.findMany({
      where: {
        collegeId,
        OR: [{ action: { startsWith: "admin." } }, { action: { startsWith: "college." } }],
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { actor: { select: { email: true } } },
    }),
    prisma.student.findMany({
      where: { collegeId, collegeApproved: false },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: { userId: true, fullName: true, rollNumber: true, createdAt: true },
    }),
    prisma.student.findMany({
      where: { collegeId, createdAt: { gte: since } },
      select: { createdAt: true },
      take: 10_000,
    }),
  ]);

  const trendMap = emptyTrend();
  for (const row of studentTrend) {
    const point = trendMap.get(dayKey(row.createdAt));
    if (point) point.students += 1;
  }

  return {
    kind: "COLLEGE",
    college: college ?? { name: "College", code: null, status: "UNKNOWN", city: null },
    cards: [
      { label: "Students", value: String(students), hint: `${approvedStudents} verified`, tone: "teal" },
      {
        label: "Pending verification",
        value: String(pendingStudents),
        hint: "Student ID reviews",
        tone: "amber",
      },
      { label: "Staff", value: String(staff), hint: "Faculty and officers", tone: "blue" },
      {
        label: "Suspended accounts",
        value: String(suspendedAccounts),
        hint: "Blocked from signing in",
        tone: "ink",
      },
      {
        label: "College ID",
        value: college?.code ?? "Not issued",
        hint: college?.status ?? "Status unknown",
        tone: "teal",
      },
    ],
    trend: [...trendMap.values()],
    alerts: toAlerts(collegeAlerts),
    actions: toAlerts(collegeActions),
    pending: pendingList.map((row) => ({
      userId: row.userId,
      fullName: row.fullName,
      rollNumber: row.rollNumber,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/** Scope helper shared by the college screens. */
export function actorOf(session: AdminSession): AdminActor {
  return { userId: session.userId, role: session.role, collegeId: session.collegeId };
}
