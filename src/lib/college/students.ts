import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { isoDate, shortDate } from "@/lib/student/dates";
import type { CollegeStudentQuery, VerificationDecisionInput } from "@/lib/validation/college";

export const PAGE_SIZE = 20;

export type StudentStatus = "PENDING" | "NEEDS_HELP" | "ON_TRACK" | "PLACEMENT_READY";

const STATUS_LABEL: Record<StudentStatus, string> = {
  PENDING: "Pending verification",
  NEEDS_HELP: "Needs help",
  ON_TRACK: "On track",
  PLACEMENT_READY: "Placement ready",
};

function statusFor(approved: boolean, average: number | null): StudentStatus {
  if (!approved) return "PENDING";
  if (average === null) return "ON_TRACK";
  if (average < 70) return "NEEDS_HELP";
  if (average >= 80) return "PLACEMENT_READY";
  return "ON_TRACK";
}

function whereFor(collegeId: string, filters: CollegeStudentQuery): Prisma.StudentWhereInput {
  const where: Prisma.StudentWhereInput = { collegeId };

  if (filters.q) {
    where.OR = [
      { fullName: { contains: filters.q, mode: "insensitive" } },
      { rollNumber: { contains: filters.q, mode: "insensitive" } },
      { course: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  if (filters.department) where.department = filters.department;
  if (filters.year) {
    // Registration maps year of study to graduationYear = this year + (5 - year).
    where.graduationYear = new Date().getFullYear() + (5 - filters.year);
  }

  switch (filters.status) {
    case "PENDING":
      where.collegeApproved = false;
      break;
    case "NEEDS_HELP":
      where.collegeApproved = true;
      where.avgScore30d = { lt: 70 };
      break;
    case "PLACEMENT_READY":
      where.collegeApproved = true;
      where.avgScore30d = { gte: 80 };
      break;
    case "ON_TRACK":
      where.collegeApproved = true;
      where.AND = [{ OR: [{ avgScore30d: null }, { avgScore30d: { gte: 70, lt: 80 } }] }];
      break;
    default:
      break;
  }

  return where;
}

export type CollegeStudentRow = {
  userId: string;
  fullName: string;
  rollNumber: string;
  email: string;
  department: string | null;
  course: string | null;
  graduationYear: number | null;
  averageScore: number | null;
  streakDays: number;
  status: StudentStatus;
  statusLabel: string;
  approved: boolean;
  joinedOn: string;
};

export type StudentSummary = {
  total: number;
  approved: number;
  pending: number;
  needsHelp: number;
  placementReady: number;
  departments: { department: string; students: number }[];
};

async function summaryFor(collegeId: string): Promise<StudentSummary> {
  const [total, approved, pending, needsHelp, placementReady, departments] = await Promise.all([
    prisma.student.count({ where: { collegeId } }),
    prisma.student.count({ where: { collegeId, collegeApproved: true } }),
    prisma.student.count({ where: { collegeId, collegeApproved: false } }),
    prisma.student.count({ where: { collegeId, collegeApproved: true, avgScore30d: { lt: 70 } } }),
    prisma.student.count({ where: { collegeId, collegeApproved: true, avgScore30d: { gte: 80 } } }),
    prisma.student.groupBy({
      by: ["department"],
      where: { collegeId },
      _count: { _all: true },
      orderBy: { _count: { department: "desc" } },
    }),
  ]);

  return {
    total,
    approved,
    pending,
    needsHelp,
    placementReady,
    departments: departments
      .filter((row): row is typeof row & { department: string } => row.department !== null)
      .map((row) => ({ department: row.department, students: row._count._all })),
  };
}

export async function listCollegeStudents(
  collegeId: string,
  filters: CollegeStudentQuery,
): Promise<{
  rows: CollegeStudentRow[];
  summary: StudentSummary;
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}> {
  const page = filters.page ?? 1;
  const where = whereFor(collegeId, filters);

  const [students, total, summary] = await Promise.all([
    prisma.student.findMany({
      where,
      orderBy: [{ fullName: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { user: { select: { email: true } } },
    }),
    prisma.student.count({ where }),
    summaryFor(collegeId),
  ]);

  const rows: CollegeStudentRow[] = students.map((student) => {
    const average = student.avgScore30d === null ? null : Math.round(student.avgScore30d);
    const status = statusFor(student.collegeApproved, average);
    return {
      userId: student.userId,
      fullName: student.fullName,
      rollNumber: student.rollNumber,
      email: student.user.email,
      department: student.department,
      course: student.course,
      graduationYear: student.graduationYear,
      averageScore: average,
      streakDays: student.streakDays,
      status,
      statusLabel: STATUS_LABEL[status],
      approved: student.collegeApproved,
      joinedOn: isoDate(student.createdAt),
    };
  });

  return {
    rows,
    summary,
    page,
    pageSize: PAGE_SIZE,
    total,
    hasMore: page * PAGE_SIZE < total,
  };
}

export type CollegeStudentDetail = CollegeStudentRow & {
  phone: string | null;
  domain: string | null;
  admissionYear: number | null;
  recentTests: { id: string; date: string; label: string; percentage: number | null }[];
  applications: { total: number; shortlisted: number; interview: number; offered: number };
  resume: { skills: number; hasResume: boolean };
};

export async function getCollegeStudent(
  collegeId: string,
  studentId: string,
): Promise<CollegeStudentDetail> {
  const student = await prisma.student.findFirst({
    where: { userId: studentId, collegeId },
    include: {
      user: { select: { email: true } },
      attempts: {
        where: { submittedAt: { not: null } },
        orderBy: { testDate: "desc" },
        take: 8,
        select: { id: true, testDate: true, score: true, total: true },
      },
      applications: { select: { status: true } },
      resume: { select: { _count: { select: { skills: true } } } },
    },
  });
  if (!student) {
    throw new ApiError(404, "STUDENT_NOT_FOUND", "That student is not in your college.");
  }

  const average = student.avgScore30d === null ? null : Math.round(student.avgScore30d);
  const status = statusFor(student.collegeApproved, average);
  const count = (value: string) => student.applications.filter((row) => row.status === value).length;

  return {
    userId: student.userId,
    fullName: student.fullName,
    rollNumber: student.rollNumber,
    email: student.user.email,
    department: student.department,
    course: student.course,
    graduationYear: student.graduationYear,
    averageScore: average,
    streakDays: student.streakDays,
    status,
    statusLabel: STATUS_LABEL[status],
    approved: student.collegeApproved,
    joinedOn: isoDate(student.createdAt),
    phone: student.phone,
    domain: student.domain,
    admissionYear: student.admissionYear,
    recentTests: student.attempts.map((attempt) => ({
      id: attempt.id,
      date: isoDate(attempt.testDate),
      label: shortDate(attempt.testDate),
      percentage:
        attempt.score !== null && attempt.total > 0
          ? Math.round((attempt.score / attempt.total) * 100)
          : null,
    })),
    applications: {
      total: student.applications.length,
      shortlisted: count("SHORTLISTED"),
      interview: count("INTERVIEW"),
      offered: count("OFFERED") + count("JOINED"),
    },
    resume: {
      hasResume: student.resume !== null,
      skills: student.resume?._count.skills ?? 0,
    },
  };
}

/** Pending students only, oldest first: the placement desk queue. */
export async function listVerificationQueue(collegeId: string): Promise<CollegeStudentRow[]> {
  const students = await prisma.student.findMany({
    where: { collegeId, collegeApproved: false },
    orderBy: { createdAt: "asc" },
    take: 50,
    include: { user: { select: { email: true } } },
  });

  return students.map((student) => {
    const average = student.avgScore30d === null ? null : Math.round(student.avgScore30d);
    return {
      userId: student.userId,
      fullName: student.fullName,
      rollNumber: student.rollNumber,
      email: student.user.email,
      department: student.department,
      course: student.course,
      graduationYear: student.graduationYear,
      averageScore: average,
      streakDays: student.streakDays,
      status: "PENDING" as const,
      statusLabel: STATUS_LABEL.PENDING,
      approved: false,
      joinedOn: isoDate(student.createdAt),
    };
  });
}

export async function decideStudentVerification(
  collegeId: string,
  staffUserId: string,
  studentId: string,
  input: VerificationDecisionInput,
): Promise<{ approved: boolean; status: StudentStatus }> {
  const student = await prisma.student.findFirst({
    where: { userId: studentId, collegeId },
    select: { userId: true, fullName: true, collegeApproved: true, avgScore30d: true },
  });
  if (!student) {
    throw new ApiError(404, "STUDENT_NOT_FOUND", "That student is not in your college.");
  }

  const approve = input.decision === "APPROVE";
  if (approve && student.collegeApproved) {
    throw new ApiError(409, "ALREADY_DECIDED", "That student is already verified.");
  }
  // Rejecting tells the student to upload clearer proof. Their access stays
  // closed, so the flag does not change and the desk can still decide later.
  const flagChanges = !approve && student.collegeApproved;

  await prisma.$transaction([
    ...(flagChanges
      ? [
          prisma.student.update({
            where: { userId: student.userId },
            data: { collegeApproved: false },
          }),
        ]
      : []),
    prisma.notification.create({
      data: {
        userId: student.userId,
        kind: "VERIFICATION",
        title: approve ? "Your college verified you" : "Your verification needs another look",
        body: approve
          ? "Jobs, applications and the library are now open to you."
          : input.note ?? "Upload a clearer college ID and your college will review it again.",
        link: approve ? "/jobs" : "/profile",
      },
    }),
  ]);

  await recordAudit({
    action: approve ? "college.student.approved" : "college.student.rejected",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: student.userId,
    detail: input.note ?? null,
  });

  const average = student.avgScore30d === null ? null : Math.round(student.avgScore30d);
  return { approved: approve, status: statusFor(approve, average) };
}

export type VerificationBoard = {
  queue: CollegeStudentRow[];
  summary: StudentSummary;
};

/** The placement desk queue plus the roster counts shown beside it. */
export async function getVerificationBoard(collegeId: string): Promise<VerificationBoard> {
  const [queue, summary] = await Promise.all([
    listVerificationQueue(collegeId),
    summaryFor(collegeId),
  ]);
  return { queue, summary };
}
