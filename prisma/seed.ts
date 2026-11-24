// Demo data for local development only. Never run against production.
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

// Argon2id is the package default (OWASP baseline parameters).
const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

const DEMO = {
  collegeCode: "COL-7K2M9X",
  studentEmail: "riya.sharma@cit.edu",
  studentId: "2024CS0147",
  studentPassword: "UniBridge#2026",
  staffEmail: "registrar@cit.edu",
  staffId: "EMP-1042",
  staffPassword: "Placement#2026",
};

async function main() {
  const studentHash = await hash(DEMO.studentPassword, ARGON2_OPTIONS);
  const staffHash = await hash(DEMO.staffPassword, ARGON2_OPTIONS);

  const college = await prisma.college.upsert({
    where: { code: DEMO.collegeCode },
    update: { status: "ACTIVE", approvedAt: new Date() },
    create: {
      name: "Calcutta Institute of Technology",
      code: DEMO.collegeCode,
      collegeType: "PRIVATE",
      university: "MAKAUT",
      registrationNo: "AICTE-1-12345678",
      address: "12 Salt Lake Sector V",
      city: "Kolkata",
      state: "West Bengal",
      pincode: "700091",
      officialEmail: DEMO.staffEmail,
      phone: "03340001234",
      website: "https://cit.example.edu",
      contactPerson: "Nabanita Ghosh",
      contactDesignation: "Registrar",
      status: "ACTIVE",
      approvedAt: new Date(),
    },
  });

  const student = await prisma.user.upsert({
    where: { email: DEMO.studentEmail },
    update: { passwordHash: studentHash, status: "ACTIVE", emailVerifiedAt: new Date() },
    create: {
      email: DEMO.studentEmail,
      passwordHash: studentHash,
      role: "STUDENT",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.student.upsert({
    where: { collegeId_rollNumber: { collegeId: college.id, rollNumber: DEMO.studentId } },
    update: { collegeApproved: true, fullName: "Riya Sharma" },
    create: {
      userId: student.id,
      collegeId: college.id,
      fullName: "Riya Sharma",
      rollNumber: DEMO.studentId,
      department: "Information Technology",
      course: "B.Tech Computer Science",
      admissionYear: new Date().getFullYear() - 2,
      graduationYear: new Date().getFullYear() + 2,
      phone: "9876543210",
      preferredLocation: "Kolkata",
      preferredWorkMode: "HYBRID",
      collegeApproved: true,
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: DEMO.staffEmail },
    update: { passwordHash: staffHash, status: "ACTIVE", emailVerifiedAt: new Date() },
    create: {
      email: DEMO.staffEmail,
      passwordHash: staffHash,
      role: "COLLEGE_ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.collegeStaff.upsert({
    where: { collegeId_staffId: { collegeId: college.id, staffId: DEMO.staffId } },
    update: { fullName: "Nabanita Ghosh" },
    create: {
      userId: staff.id,
      collegeId: college.id,
      staffId: DEMO.staffId,
      fullName: "Nabanita Ghosh",
      designation: "Registrar",
    },
  });

  console.log(`
UniBridge demo accounts (local only)
------------------------------------
College ID : ${DEMO.collegeCode}  (Calcutta Institute of Technology)

Student      ${DEMO.studentId}  /  ${DEMO.studentPassword}
College staff ${DEMO.staffId}  /  ${DEMO.staffPassword}
`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
