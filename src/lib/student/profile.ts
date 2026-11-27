import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import type { StudentProfileInput } from "@/lib/validation/student";

export type StudentProfile = {
  userId: string;
  email: string;
  fullName: string;
  rollNumber: string;
  department: string | null;
  course: string | null;
  admissionYear: number | null;
  graduationYear: number | null;
  phone: string | null;
  domain: string | null;
  preferredLocation: string | null;
  preferredWorkMode: string | null;
  college: { name: string; code: string | null; city: string | null };
  verifiedEmail: boolean;
  collegeApproved: boolean;
};

export async function getStudentProfile(userId: string): Promise<StudentProfile> {
  const student = await prisma.student.findUnique({
    where: { userId },
    include: {
      college: { select: { name: true, code: true, city: true } },
      user: { select: { email: true, emailVerifiedAt: true } },
    },
  });
  if (!student) {
    throw new ApiError(404, "STUDENT_PROFILE_MISSING", "Your student profile could not be found.");
  }

  return {
    userId: student.userId,
    email: student.user.email,
    fullName: student.fullName,
    rollNumber: student.rollNumber,
    department: student.department,
    course: student.course,
    admissionYear: student.admissionYear,
    graduationYear: student.graduationYear,
    phone: student.phone,
    domain: student.domain,
    preferredLocation: student.preferredLocation,
    preferredWorkMode: student.preferredWorkMode,
    college: {
      name: student.college.name,
      code: student.college.code,
      city: student.college.city,
    },
    verifiedEmail: student.user.emailVerifiedAt !== null,
    collegeApproved: student.collegeApproved,
  };
}

export async function updateStudentProfile(
  userId: string,
  input: StudentProfileInput,
): Promise<StudentProfile> {
  await prisma.student.update({
    where: { userId },
    data: {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.department !== undefined ? { department: input.department } : {}),
      ...(input.course !== undefined ? { course: input.course } : {}),
      ...(input.graduationYear !== undefined ? { graduationYear: input.graduationYear } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.domain !== undefined ? { domain: input.domain } : {}),
      ...(input.preferredLocation !== undefined
        ? { preferredLocation: input.preferredLocation }
        : {}),
      ...(input.preferredWorkMode !== undefined
        ? { preferredWorkMode: input.preferredWorkMode }
        : {}),
    },
  });

  await recordAudit({
    action: "student.profile.updated",
    outcome: "SUCCESS",
    actorId: userId,
    detail: Object.keys(input).join(","),
  });

  return getStudentProfile(userId);
}
