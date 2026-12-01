import "server-only";

import { hash } from "@node-rs/argon2";

import { prisma } from "@/lib/db";
import { DEMO_COLLEGE, DEMO_CREDENTIALS, DEMO_PASSWORD } from "@/lib/demo-credentials";
import { env } from "@/lib/env";
import { addDays, startOfDay } from "@/lib/student/dates";
import { DEMO_DOMAIN, ensureStudentContent } from "@/lib/student/seed";

const DEMO_STUDENT_EMAIL = "demo.student@unibridge.local";
const DEMO_STAFF_EMAIL = "demo.college@unibridge.local";

type DemoClassmate = {
  email: string;
  fullName: string;
  rollNumber: string;
  department: string;
  course: string;
  year: number;
  averageScore: number | null;
  streakDays: number;
  approved: boolean;
};

/** A believable roster so the college screens have rows to search and filter. */
const DEMO_ROSTER: DemoClassmate[] = [
  { email: "demo.roster.arjun@unibridge.local", fullName: "Arjun Nair", rollNumber: "2023CS0088", department: "Computer Science", course: "B.Tech Computer Science", year: 3, averageScore: 88, streakDays: 21, approved: true },
  { email: "demo.roster.fatima@unibridge.local", fullName: "Fatima Sheikh", rollNumber: "2024NU0031", department: "Nursing", course: "B.Sc Nursing", year: 2, averageScore: 74, streakDays: 4, approved: true },
  { email: "demo.roster.ishaan@unibridge.local", fullName: "Ishaan Verma", rollNumber: "2023EE0192", department: "Electronics", course: "B.Tech Electronics", year: 3, averageScore: 69, streakDays: 2, approved: true },
  { email: "demo.roster.meera@unibridge.local", fullName: "Meera Iyer", rollNumber: "2022MB0044", department: "Management", course: "MBA", year: 4, averageScore: 85, streakDays: 16, approved: true },
  { email: "demo.roster.karan@unibridge.local", fullName: "Karan Bose", rollNumber: "2023ME0120", department: "Mechanical", course: "B.Tech Mechanical", year: 3, averageScore: 61, streakDays: 0, approved: true },
  { email: "demo.roster.sneha@unibridge.local", fullName: "Sneha Roy", rollNumber: "2024ED0059", department: "Education", course: "B.Ed", year: 2, averageScore: 79, streakDays: 8, approved: true },
  { email: "demo.roster.rahul@unibridge.local", fullName: "Rahul Das", rollNumber: "2025ME0177", department: "Mechanical", course: "B.Tech Mechanical", year: 1, averageScore: null, streakDays: 0, approved: false },
  { email: "demo.roster.nisha@unibridge.local", fullName: "Nisha Paul", rollNumber: "2025CS0210", department: "Computer Science", course: "B.Tech Computer Science", year: 1, averageScore: null, streakDays: 0, approved: false },
];

const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

// Held on globalThis so a dev hot-reload does not re-run the seed (and the
// argon2 hash) on the next login-page visit.
const demoGlobal = globalThis as unknown as { ubDemoPending?: Promise<boolean> | null };
if (!("ubDemoPending" in demoGlobal)) demoGlobal.ubDemoPending = null;

/**
 * Creates the demo college, student and college-admin accounts if they are
 * missing, and restores them to a known-good state (verified email, active
 * account, approved college, demo password) so the demo buttons always work.
 * Runs at most once per server process and is a no-op outside development.
 */
export async function ensureDemoAccounts(): Promise<boolean> {
  if (!env.demoAccounts) return false;

  demoGlobal.ubDemoPending ??= createDemoAccounts().catch((error: unknown) => {
    console.error("Demo accounts could not be prepared:", error);
    demoGlobal.ubDemoPending = null;
    return false;
  });

  return demoGlobal.ubDemoPending;
}

async function createDemoAccounts(): Promise<boolean> {
  const passwordHash = await hash(DEMO_PASSWORD, ARGON2_OPTIONS);
  const now = new Date();

  const college = await prisma.college.upsert({
    where: { code: DEMO_COLLEGE.code },
    update: { status: "ACTIVE", approvedAt: now },
    create: {
      name: DEMO_COLLEGE.name,
      code: DEMO_COLLEGE.code,
      collegeType: "PRIVATE",
      university: "UniBridge Demo University",
      registrationNo: "DEMO-REG-0001",
      address: "1 Bridge Road",
      city: DEMO_COLLEGE.city,
      state: DEMO_COLLEGE.state,
      pincode: "700001",
      officialEmail: DEMO_STAFF_EMAIL,
      phone: "03340000000",
      contactPerson: DEMO_CREDENTIALS.college.name,
      contactDesignation: "Placement Officer",
      status: "ACTIVE",
      approvedAt: now,
    },
  });

  const studentUser = await prisma.user.upsert({
    where: { email: DEMO_STUDENT_EMAIL },
    update: {
      passwordHash,
      status: "ACTIVE",
      emailVerifiedAt: now,
      failedLogins: 0,
      lockedUntil: null,
      deletedAt: null,
    },
    create: {
      email: DEMO_STUDENT_EMAIL,
      passwordHash,
      role: "STUDENT",
      status: "ACTIVE",
      emailVerifiedAt: now,
    },
  });

  const demoStudent = await prisma.student.upsert({
    where: {
      collegeId_rollNumber: {
        collegeId: college.id,
        rollNumber: DEMO_CREDENTIALS.student.memberId,
      },
    },
    update: { fullName: DEMO_CREDENTIALS.student.name, collegeApproved: true },
    create: {
      userId: studentUser.id,
      collegeId: college.id,
      fullName: DEMO_CREDENTIALS.student.name,
      rollNumber: DEMO_CREDENTIALS.student.memberId,
      department: "Computer Science",
      course: "B.Tech Computer Science",
      admissionYear: now.getFullYear() - 2,
      graduationYear: now.getFullYear() + 2,
      phone: "9876500000",
      domain: "Information Technology",
      preferredLocation: "Kolkata",
      preferredWorkMode: "HYBRID",
      collegeApproved: true,
    },
  });

  // Question bank, courses, library, placements, resume and test history so the
  // student screens and their APIs have real rows to read.
  await ensureStudentContent({ collegeId: college.id, studentId: demoStudent.userId });

  // Classmates for the college roster, verification queue and analytics.
  await ensureDemoRoster(college.id, passwordHash);

  const staffUser = await prisma.user.upsert({
    where: { email: DEMO_STAFF_EMAIL },
    update: {
      passwordHash,
      status: "ACTIVE",
      emailVerifiedAt: now,
      failedLogins: 0,
      lockedUntil: null,
      deletedAt: null,
    },
    create: {
      email: DEMO_STAFF_EMAIL,
      passwordHash,
      role: "COLLEGE_ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: now,
    },
  });

  await prisma.collegeStaff.upsert({
    where: {
      collegeId_staffId: {
        collegeId: college.id,
        staffId: DEMO_CREDENTIALS.college.memberId,
      },
    },
    update: { fullName: DEMO_CREDENTIALS.college.name, designation: "Placement Officer" },
    create: {
      userId: staffUser.id,
      collegeId: college.id,
      staffId: DEMO_CREDENTIALS.college.memberId,
      fullName: DEMO_CREDENTIALS.college.name,
      designation: "Placement Officer",
    },
  });

  return true;
}

async function ensureDemoRoster(collegeId: string, passwordHash: string): Promise<void> {
  const now = new Date();
  const questions = await prisma.question.findMany({
    where: { domain: DEMO_DOMAIN, active: true },
    orderBy: { createdAt: "asc" },
    take: 10,
    select: { id: true },
  });

  for (const person of DEMO_ROSTER) {
    const user = await prisma.user.upsert({
      where: { email: person.email },
      update: {
        passwordHash,
        status: "ACTIVE",
        emailVerifiedAt: now,
        failedLogins: 0,
        lockedUntil: null,
        deletedAt: null,
      },
      create: {
        email: person.email,
        passwordHash,
        role: "STUDENT",
        status: "ACTIVE",
        emailVerifiedAt: now,
      },
    });

    const student = await prisma.student.upsert({
      where: {
        collegeId_rollNumber: { collegeId, rollNumber: person.rollNumber },
      },
      update: {
        fullName: person.fullName,
        department: person.department,
        course: person.course,
        collegeApproved: person.approved,
        avgScore30d: person.averageScore,
        streakDays: person.streakDays,
      },
      create: {
        userId: user.id,
        collegeId,
        fullName: person.fullName,
        rollNumber: person.rollNumber,
        department: person.department,
        course: person.course,
        admissionYear: now.getFullYear() - (person.year - 1),
        graduationYear: now.getFullYear() + (5 - person.year),
        domain: DEMO_DOMAIN,
        collegeApproved: person.approved,
        avgScore30d: person.averageScore,
        streakDays: person.streakDays,
      },
    });

    // Recent daily tests so the student profile has a practice history.
    if (person.averageScore === null || questions.length === 0) continue;
    if ((await prisma.testAttempt.count({ where: { studentId: student.userId } })) > 0) continue;

    const total = questions.length;
    const percentages = [person.averageScore - 5, person.averageScore, person.averageScore + 2];
    for (const [index, raw] of percentages.entries()) {
      const percentage = Math.min(100, Math.max(0, raw));
      const day = addDays(startOfDay(), -(2 + index * 2));
      await prisma.testAttempt.create({
        data: {
          studentId: student.userId,
          domain: DEMO_DOMAIN,
          testDate: day,
          questionIds: questions.map((question) => question.id),
          score: Math.round((percentage / 100) * total),
          total,
          durationSec: 480,
          startedAt: day,
          submittedAt: day,
        },
      });
    }
  }
}
