import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { isSuperAdmin } from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";
import { decideStudentVerification } from "@/lib/college/students";
import type { AdminVerificationInput } from "@/lib/validation/admin";

export type AdminVerificationRow = {
  userId: string;
  fullName: string;
  rollNumber: string;
  email: string;
  department: string | null;
  course: string | null;
  collegeId: string;
  collegeName: string;
  createdAt: string;
};

/** Pending Student ID reviews, limited to the admin's own college. */
export async function listAdminVerifications(
  session: AdminSession,
  limit = 50,
): Promise<AdminVerificationRow[]> {
  const students = await prisma.student.findMany({
    where: {
      collegeApproved: false,
      ...(isSuperAdmin(session.role)
        ? {}
        : { collegeId: session.collegeId ?? "00000000-0000-0000-0000-000000000000" }),
    },
    orderBy: { createdAt: "asc" },
    take: Math.min(Math.max(limit, 1), 100),
    select: {
      userId: true,
      fullName: true,
      rollNumber: true,
      department: true,
      course: true,
      collegeId: true,
      createdAt: true,
      college: { select: { name: true } },
      user: { select: { email: true } },
    },
  });

  return students.map((student) => ({
    userId: student.userId,
    fullName: student.fullName,
    rollNumber: student.rollNumber,
    email: student.user.email,
    department: student.department,
    course: student.course,
    collegeId: student.collegeId,
    collegeName: student.college.name,
    createdAt: student.createdAt.toISOString(),
  }));
}

/**
 * Approves or rejects a Student ID check. The college is read from the student
 * row and compared with the session, never taken from the request.
 */
export async function decideAdminVerification(
  session: AdminSession,
  studentId: string,
  input: AdminVerificationInput,
): Promise<{ approved: boolean; status: string }> {
  const student = await prisma.student.findUnique({
    where: { userId: studentId },
    select: { userId: true, collegeId: true },
  });
  if (!student) {
    throw new ApiError(404, "STUDENT_NOT_FOUND", "That student could not be found.");
  }
  if (!isSuperAdmin(session.role) && student.collegeId !== session.collegeId) {
    throw new ApiError(404, "STUDENT_NOT_FOUND", "That student could not be found.");
  }
  if (isSuperAdmin(session.role)) {
    // A super admin may approve on behalf of a college; the actor is recorded.
    const result = await decideStudentVerification(
      student.collegeId,
      session.userId,
      studentId,
      { decision: input.decision, note: input.note },
    );
    return { approved: result.approved, status: result.status };
  }

  const result = await decideStudentVerification(
    student.collegeId,
    session.userId,
    studentId,
    { decision: input.decision, note: input.note },
  );
  return { approved: result.approved, status: result.status };
}
