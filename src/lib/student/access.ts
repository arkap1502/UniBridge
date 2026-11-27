import "server-only";

import { getAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";

/** Everything a student service needs, resolved once per request. */
export type StudentSession = {
  userId: string;
  collegeId: string;
  domain: string;
  fullName: string;
  rollNumber: string;
  collegeName: string;
  collegeApproved: boolean;
};

export const DEFAULT_DOMAIN = "Information Technology";

/**
 * Guards every `/api/v1/student/*` route: an active, verified student whose
 * college has approved them. Ownership always comes from the session, never
 * from the request body or query string.
 */
export async function requireStudentSession(): Promise<StudentSession> {
  const context = await getAuthContext();
  if (!context) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (context.user.role !== "STUDENT") {
    throw new ApiError(403, "STUDENT_ONLY", "This is a student-only area.");
  }

  const student = await prisma.student.findUnique({
    where: { userId: context.user.id },
    include: { college: true },
  });
  if (!student) {
    throw new ApiError(403, "STUDENT_PROFILE_MISSING", "Finish your student profile first.");
  }
  if (context.restrictedReason === "COLLEGE_APPROVAL") {
    throw new ApiError(403, "COLLEGE_NOT_APPROVED", "Your college is still being verified.");
  }
  if (context.restrictedReason === "STUDENT_APPROVAL" || !student.collegeApproved) {
    throw new ApiError(403, "STUDENT_NOT_APPROVED", "Your college has not confirmed your enrolment yet.");
  }

  return {
    userId: student.userId,
    collegeId: student.collegeId,
    domain: student.domain ?? DEFAULT_DOMAIN,
    fullName: student.fullName,
    rollNumber: student.rollNumber,
    collegeName: student.college.name,
    collegeApproved: student.collegeApproved,
  };
}
