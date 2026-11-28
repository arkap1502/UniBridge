import "server-only";

import { hash } from "@node-rs/argon2";

import { prisma } from "@/lib/db";
import { DEMO_COLLEGE, DEMO_CREDENTIALS, DEMO_PASSWORD } from "@/lib/demo-credentials";
import { env } from "@/lib/env";
import { ensureStudentContent } from "@/lib/student/seed";

const DEMO_STUDENT_EMAIL = "demo.student@unibridge.local";
const DEMO_STAFF_EMAIL = "demo.college@unibridge.local";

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
