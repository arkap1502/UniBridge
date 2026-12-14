import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { recordAudit } from "@/lib/auth/audit";
import { securityAlert } from "@/lib/security-alerts";
import { isSuperAdmin } from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";
import { issueCollegeCode, reviewCollege } from "@/lib/platform/colleges";
import type {
  AdminCollegeDecisionInput,
  AdminCollegeProfileInput,
  AdminCollegeQuery,
} from "@/lib/validation/admin";

const PAGE_SIZE = 20;

export type AdminCollegeRow = {
  id: string;
  name: string;
  code: string | null;
  status: string;
  city: string | null;
  state: string | null;
  collegeType: string | null;
  university: string | null;
  registrationNo: string | null;
  address: string | null;
  pincode: string | null;
  officialEmail: string | null;
  phone: string | null;
  website: string | null;
  contactPerson: string | null;
  contactDesignation: string | null;
  createdAt: string;
  approvedAt: string | null;
  students: number;
  staff: number;
  pendingStudents: number;
};

export type AdminCollegeBoard = {
  rows: AdminCollegeRow[];
  summary: {
    total: number;
    pending: number;
    active: number;
    suspended: number;
    rejected: number;
  };
  page: number;
  hasMore: boolean;
};

function toRow(college: {
  id: string;
  name: string;
  code: string | null;
  status: string;
  city: string | null;
  state: string | null;
  collegeType: string | null;
  university: string | null;
  registrationNo: string | null;
  address: string | null;
  pincode: string | null;
  officialEmail: string | null;
  phone: string | null;
  website: string | null;
  contactPerson: string | null;
  contactDesignation: string | null;
  createdAt: Date;
  approvedAt: Date | null;
  _count: { students: number; staff: number };
  students?: { userId: string }[];
}): AdminCollegeRow {
  return {
    id: college.id,
    name: college.name,
    code: college.code,
    status: college.status,
    city: college.city,
    state: college.state,
    collegeType: college.collegeType,
    university: college.university,
    registrationNo: college.registrationNo,
    address: college.address,
    pincode: college.pincode,
    officialEmail: college.officialEmail,
    phone: college.phone,
    website: college.website,
    contactPerson: college.contactPerson,
    contactDesignation: college.contactDesignation,
    createdAt: college.createdAt.toISOString(),
    approvedAt: college.approvedAt ? college.approvedAt.toISOString() : null,
    students: college._count.students,
    staff: college._count.staff,
    pendingStudents: college.students?.length ?? 0,
  };
}

const collegeSelect = {
  id: true,
  name: true,
  code: true,
  status: true,
  city: true,
  state: true,
  collegeType: true,
  university: true,
  registrationNo: true,
  address: true,
  pincode: true,
  officialEmail: true,
  phone: true,
  website: true,
  contactPerson: true,
  contactDesignation: true,
  createdAt: true,
  approvedAt: true,
  _count: { select: { students: true, staff: true } },
} as const;

/**
 * College directory. A college admin's id is injected here, never taken from
 * the query, so changing a parameter cannot widen the result set.
 */
export async function listAdminColleges(
  session: AdminSession,
  query: AdminCollegeQuery,
): Promise<AdminCollegeBoard> {
  const page = query.page ?? 1;
  const scope = isSuperAdmin(session.role)
    ? {}
    : { id: session.collegeId ?? "00000000-0000-0000-0000-000000000000" };

  const where = {
    ...scope,
    ...(query.status ? { status: query.status } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: "insensitive" as const } },
            { code: { contains: query.q, mode: "insensitive" as const } },
            { city: { contains: query.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [colleges, total, byStatus] = await Promise.all([
    prisma.college.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        ...collegeSelect,
        students: { where: { collegeApproved: false }, select: { userId: true } },
      },
    }),
    prisma.college.count({ where }),
    prisma.college.groupBy({ by: ["status"], _count: { _all: true }, where: scope }),
  ]);

  const statusCount = (status: string) =>
    byStatus.find((row) => row.status === status)?._count._all ?? 0;

  return {
    rows: colleges.map(toRow),
    summary: {
      total: byStatus.reduce((sum, row) => sum + row._count._all, 0),
      pending: statusCount("PENDING"),
      active: statusCount("ACTIVE"),
      suspended: statusCount("SUSPENDED"),
      rejected: statusCount("REJECTED"),
    },
    page,
    hasMore: page * PAGE_SIZE < total,
  };
}

export type AdminCollegeDetail = AdminCollegeRow & {
  admins: {
    userId: string;
    fullName: string;
    email: string;
    staffId: string;
    designation: string | null;
    lastLoginAt: string | null;
    emailVerified: boolean;
    status: string;
  }[];
  recentAudit: {
    id: string;
    action: string;
    outcome: string | null;
    detail: string | null;
    actorEmail: string | null;
    createdAt: string;
  }[];
};

function assertReachable(session: AdminSession, collegeId: string): void {
  if (isSuperAdmin(session.role)) return;
  if (session.collegeId !== collegeId) {
    // Answer as "not found" so the endpoint cannot confirm another college.
    throw new ApiError(404, "COLLEGE_NOT_FOUND", "That college could not be found.");
  }
}

export async function getAdminCollege(
  session: AdminSession,
  collegeId: string,
): Promise<AdminCollegeDetail> {
  assertReachable(session, collegeId);

  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    select: {
      ...collegeSelect,
      students: { where: { collegeApproved: false }, select: { userId: true } },
      staff: {
        orderBy: { fullName: "asc" },
        take: 50,
        select: {
          userId: true,
          staffId: true,
          fullName: true,
          designation: true,
          user: {
            select: { email: true, role: true, status: true, lastLoginAt: true, emailVerifiedAt: true },
          },
        },
      },
    },
  });
  if (!college) {
    throw new ApiError(404, "COLLEGE_NOT_FOUND", "That college could not be found.");
  }

  const audit = await prisma.auditLog.findMany({
    where: { collegeId },
    orderBy: { createdAt: "desc" },
    take: 15,
    include: { actor: { select: { email: true } } },
  });

  return {
    ...toRow(college),
    admins: college.staff.map((member) => ({
      userId: member.userId,
      fullName: member.fullName,
      email: member.user.email,
      staffId: member.staffId,
      designation: member.designation,
      lastLoginAt: member.user.lastLoginAt?.toISOString() ?? null,
      emailVerified: member.user.emailVerifiedAt !== null,
      status: member.user.status,
    })),
    recentAudit: audit.map((row) => ({
      id: row.id,
      action: row.action,
      outcome: row.outcome,
      detail: row.detail,
      actorEmail: row.actor?.email ?? null,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/** Approve, reject, suspend or reactivate. Super admin only. */
export async function decideAdminCollege(
  session: AdminSession,
  collegeId: string,
  input: AdminCollegeDecisionInput,
): Promise<{ id: string; status: string; code: string | null }> {
  if (!isSuperAdmin(session.role)) {
    throw new ApiError(403, "PLATFORM_ONLY", "Only the platform team can change a college's status.");
  }
  return reviewCollege(session.userId, collegeId, input);
}

/** Profile corrections. A college admin may only edit their own college. */
export async function updateAdminCollegeProfile(
  session: AdminSession,
  collegeId: string,
  input: AdminCollegeProfileInput,
): Promise<AdminCollegeRow> {
  assertReachable(session, collegeId);

  const existing = await prisma.college.findUnique({
    where: { id: collegeId },
    select: { id: true, name: true, officialEmail: true },
  });
  if (!existing) {
    throw new ApiError(404, "COLLEGE_NOT_FOUND", "That college could not be found.");
  }

  // An official email is a unique login-adjacent value: only the platform team
  // may move it, so a college cannot claim an address it does not control.
  if (input.officialEmail && input.officialEmail !== existing.officialEmail && !isSuperAdmin(session.role)) {
    throw new ApiError(
      403,
      "PLATFORM_ONLY",
      "Ask the platform team to change the official email address.",
    );
  }

  const updated = await prisma.college.update({
    where: { id: collegeId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.city !== undefined ? { city: input.city ?? null } : {}),
      ...(input.state !== undefined ? { state: input.state ?? null } : {}),
      ...(input.address !== undefined ? { address: input.address ?? null } : {}),
      ...(input.pincode !== undefined ? { pincode: input.pincode ?? null } : {}),
      ...(input.phone !== undefined ? { phone: input.phone ?? null } : {}),
      ...(input.website !== undefined ? { website: input.website ?? null } : {}),
      ...(input.officialEmail !== undefined ? { officialEmail: input.officialEmail ?? null } : {}),
      ...(input.contactPerson !== undefined ? { contactPerson: input.contactPerson ?? null } : {}),
      ...(input.contactDesignation !== undefined
        ? { contactDesignation: input.contactDesignation ?? null }
        : {}),
    },
    select: {
      ...collegeSelect,
      students: { where: { collegeApproved: false }, select: { userId: true } },
    },
  });

  await recordAudit({
    action: "admin.college.profile_updated",
    outcome: "SUCCESS",
    actorId: session.userId,
    target: collegeId,
    collegeId,
    detail: Object.keys(input).join(", "),
  });

  return toRow(updated);
}

/** Issues a fresh College ID. Super admin only; the old code stops working. */
export async function reissueCollegeCode(
  session: AdminSession,
  collegeId: string,
): Promise<{ id: string; code: string }> {
  if (!isSuperAdmin(session.role)) {
    throw new ApiError(403, "PLATFORM_ONLY", "Only the platform team can issue a College ID.");
  }
  const college = await prisma.college.findUnique({
    where: { id: collegeId },
    select: { id: true, name: true, status: true, code: true },
  });
  if (!college) {
    throw new ApiError(404, "COLLEGE_NOT_FOUND", "That college could not be found.");
  }
  if (college.status !== "ACTIVE") {
    throw new ApiError(409, "COLLEGE_NOT_ACTIVE", "Approve the college before issuing its ID.");
  }

  const code = await issueCollegeCode();
  await prisma.college.update({ where: { id: collegeId }, data: { code } });

  await recordAudit({
    action: "admin.college.code_reissued",
    outcome: "SUCCESS",
    actorId: session.userId,
    target: collegeId,
    collegeId,
    detail: `previous ${college.code ?? "none"} -> ${code}`,
  });
  await securityAlert(
    "admin.college.code_reissued",
    `College ${college.name} (${collegeId}) received a new College ID from ${session.userId}.`,
  );

  return { id: collegeId, code };
}
