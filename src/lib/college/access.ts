import "server-only";

import { getAuthContext } from "@/lib/auth/session";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";

/** Everything a college service needs, resolved once per request. */
export type CollegeSession = {
  userId: string;
  staffId: string;
  fullName: string;
  designation: string | null;
  role: string;
  collegeId: string;
  collegeName: string;
  collegeCode: string | null;
};

export type CollegeLimit = "read" | "write" | "search";

/** Roles allowed per action. Ownership always comes from the session. */
export const PLACEMENT_ROLES = ["COLLEGE_ADMIN", "PLACEMENT"] as const;
export const LIBRARY_ROLES = ["COLLEGE_ADMIN", "LIBRARIAN"] as const;
export const ACADEMIC_ROLES = ["COLLEGE_ADMIN", "FACULTY", "PLACEMENT"] as const;
export const ADMIN_ROLES = ["COLLEGE_ADMIN"] as const;

const LIMIT_CONFIG = {
  read: LIMITS.collegeRead,
  write: LIMITS.collegeWrite,
  search: LIMITS.collegeSearch,
} as const;

/**
 * Guards every `/api/v1/college/*` route: an active staff account at an
 * approved college, under a per-staff rate limit. Pass `roles` to narrow the
 * action to the roles that own it.
 */
export async function requireCollegeSession(
  kind: CollegeLimit = "read",
  roles?: readonly string[],
): Promise<CollegeSession> {
  const context = await getAuthContext();
  if (!context) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (!context.staff) {
    throw new ApiError(403, "COLLEGE_ONLY", "This is a college-only area.");
  }
  if (!context.college || context.restrictedReason === "COLLEGE_APPROVAL") {
    throw new ApiError(403, "COLLEGE_NOT_APPROVED", "Your college is still being verified.");
  }
  if (roles && !roles.includes(context.user.role)) {
    throw new ApiError(403, "ROLE_NOT_ALLOWED", "Your role cannot do that.");
  }

  const config = LIMIT_CONFIG[kind];
  const limit = await consumeRateLimit(
    `college:${kind}:${context.user.id}`,
    config.limit,
    config.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  return {
    userId: context.user.id,
    staffId: context.staff.staffId,
    fullName: context.staff.fullName,
    designation: context.staff.designation,
    role: context.user.role,
    collegeId: context.college.id,
    collegeName: context.college.name,
    collegeCode: context.college.code,
  };
}

/** Confirms a student row belongs to the staff member's own college. */
export async function assertStudentInCollege(
  collegeId: string,
  studentId: string,
): Promise<{ userId: string; fullName: string; rollNumber: string; collegeApproved: boolean }> {
  const student = await prisma.student.findFirst({
    where: { userId: studentId, collegeId },
    select: { userId: true, fullName: true, rollNumber: true, collegeApproved: true },
  });
  if (!student) {
    throw new ApiError(404, "STUDENT_NOT_FOUND", "That student is not in your college.");
  }
  return student;
}
