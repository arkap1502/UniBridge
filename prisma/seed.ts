// Demo data for local development only. Never run against production.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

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
  platformEmail: "platform@unibridge.local",
  platformPassword: "Platform#2026",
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

  /* ------------------------------------------------- demo learning content */
  const topic = await prisma.topic.upsert({
    where: { domain_name: { domain: "Information Technology", name: "SQL joins" } },
    update: {},
    create: { domain: "Information Technology", name: "SQL joins" },
  });

  const questions: { body: string; options: { id: string; text: string }[]; correct: string; explanation: string }[] = [
    {
      body: "Which JOIN returns only rows with matching values in both tables?",
      options: [
        { id: "a", text: "LEFT JOIN" },
        { id: "b", text: "INNER JOIN" },
        { id: "c", text: "FULL JOIN" },
        { id: "d", text: "CROSS JOIN" },
      ],
      correct: "b",
      explanation: "INNER JOIN keeps rows where the join condition is true in both tables.",
    },
    {
      body: "A LEFT JOIN keeps every row from which table?",
      options: [
        { id: "a", text: "The right table" },
        { id: "b", text: "Both tables" },
        { id: "c", text: "The left table" },
        { id: "d", text: "Neither table" },
      ],
      correct: "c",
      explanation: "LEFT JOIN keeps all left rows, filling NULL where the right side has no match.",
    },
    {
      body: "What does a FULL OUTER JOIN return?",
      options: [
        { id: "a", text: "Only matched rows" },
        { id: "b", text: "All rows from both tables, matched where possible" },
        { id: "c", text: "Only unmatched rows" },
        { id: "d", text: "The cartesian product" },
      ],
      correct: "b",
      explanation: "FULL OUTER JOIN keeps unmatched rows from both sides with NULLs.",
    },
    {
      body: "Which clause filters rows after grouping?",
      options: [
        { id: "a", text: "WHERE" },
        { id: "b", text: "HAVING" },
        { id: "c", text: "ORDER BY" },
        { id: "d", text: "LIMIT" },
      ],
      correct: "b",
      explanation: "WHERE runs before GROUP BY; HAVING filters the grouped result.",
    },
    {
      body: "What is a primary key?",
      options: [
        { id: "a", text: "A column that may repeat values" },
        { id: "b", text: "A unique, non-null identifier for a row" },
        { id: "c", text: "A foreign table" },
        { id: "d", text: "An index on every column" },
      ],
      correct: "b",
      explanation: "A primary key uniquely identifies each row and cannot be NULL.",
    },
    {
      body: "Which statement adds a new row to a table?",
      options: [
        { id: "a", text: "UPDATE" },
        { id: "b", text: "INSERT INTO" },
        { id: "c", text: "ALTER TABLE" },
        { id: "d", text: "MERGE" },
      ],
      correct: "b",
      explanation: "INSERT INTO adds rows; UPDATE changes existing rows.",
    },
    {
      body: "What does an index mainly improve?",
      options: [
        { id: "a", text: "Write durability" },
        { id: "b", text: "Read lookup speed" },
        { id: "c", text: "Table size" },
        { id: "d", text: "Backup speed" },
      ],
      correct: "b",
      explanation: "An index speeds up lookups at some cost to writes and storage.",
    },
    {
      body: "Which normal form removes partial dependency on a composite key?",
      options: [
        { id: "a", text: "1NF" },
        { id: "b", text: "2NF" },
        { id: "c", text: "3NF" },
        { id: "d", text: "BCNF" },
      ],
      correct: "b",
      explanation: "2NF requires every non-key column to depend on the whole key.",
    },
    {
      body: "What does GROUP BY do?",
      options: [
        { id: "a", text: "Sorts rows" },
        { id: "b", text: "Combines rows into groups for aggregates" },
        { id: "c", text: "Joins two tables" },
        { id: "d", text: "Deletes duplicates" },
      ],
      correct: "b",
      explanation: "GROUP BY creates groups that aggregate functions summarise.",
    },
    {
      body: "Which JOIN can produce duplicate rows when a key appears many times?",
      options: [
        { id: "a", text: "Any join with a one-to-many relationship" },
        { id: "b", text: "Only CROSS JOIN" },
        { id: "c", text: "Only INNER JOIN" },
        { id: "d", text: "No join can" },
      ],
      correct: "a",
      explanation: "A one-to-many join repeats the one side for each matching row.",
    },
  ];

  for (const question of questions) {
    await prisma.question.upsert({
      where: { domain_body: { domain: "Information Technology", body: question.body } },
      update: { topicId: topic.id, active: true },
      create: {
        domain: "Information Technology",
        topicId: topic.id,
        body: question.body,
        options: question.options,
        correctOption: question.correct,
        explanation: question.explanation,
        difficulty: 2,
        active: true,
      },
    });
  }

  const course = await prisma.course.findFirst({
    where: { collegeId: college.id, title: "Placement readiness" },
    select: { id: true },
  });
  if (!course) {
    await prisma.course.create({
      data: {
        collegeId: college.id,
        department: "Information Technology",
        domain: "Information Technology",
        title: "Placement readiness",
        description: "Short lessons on SQL, interviews and aptitude.",
        tag: "Placements",
        level: "Beginner",
        videos: {
          create: [
            {
              title: "Joins, step by step",
              storageKey: `college/${college.id}/videos/joins.mp4`,
              durationSec: 540,
              scanStatus: "CLEAN",
              position: 0,
            },
            {
              title: "Answering STAR questions",
              storageKey: `college/${college.id}/videos/star.mp4`,
              durationSec: 420,
              scanStatus: "CLEAN",
              position: 1,
            },
          ],
        },
      },
    });
  }

  const acme = await prisma.company.upsert({
    where: { name: "Acme Tech" },
    update: {},
    create: {
      name: "Acme Tech",
      industry: "Information Technology",
      description:
        "A demo employer used in the UniBridge seed. Acme Tech builds analytics tools and hires interns through college placement drives.",
      size: "11–50 employees",
      location: "Kolkata",
      verified: true,
    },
  });
  const nova = await prisma.company.upsert({
    where: { name: "Nova Analytics" },
    update: {},
    create: {
      name: "Nova Analytics",
      industry: "Information Technology",
      description:
        "A demo employer used in the UniBridge seed. Nova Analytics builds internal data products with TypeScript and PostgreSQL.",
      size: "51–200 employees",
      location: "Bengaluru",
      verified: true,
    },
  });

  const demoJobs = [
    {
      companyId: acme.id,
      employerName: "Acme Tech",
      type: "INTERNSHIP",
      employmentType: "INTERNSHIP",
      experienceLevel: "INTERNSHIP",
      salaryMin: 20000,
      salaryMax: 20000,
      title: "Junior Data Analyst Intern",
      description:
        "Work with a senior analyst on SQL reporting, dashboards and data quality checks. You will ship one small analysis each week and present it at the team demo.",
      domain: "Information Technology",
      requiredSkills: ["SQL", "Excel", "Communication"],
      minScore: 60,
      location: "Kolkata",
      workMode: "HYBRID",
      payText: "20,000 / month",
      applyBy: new Date(Date.now() + 12 * 86_400_000),
    },
    {
      companyId: nova.id,
      employerName: "Nova Analytics",
      type: "JOB",
      employmentType: "FULL_TIME",
      experienceLevel: "FRESHER",
      salaryMin: 800000,
      salaryMax: 1000000,
      title: "Associate Software Engineer",
      description:
        "Build internal tools with TypeScript and PostgreSQL. You will pair with a mentor, review code and take small features from design to release.",
      domain: "Information Technology",
      requiredSkills: ["TypeScript", "SQL", "Git"],
      minScore: undefined,
      location: "Bengaluru",
      workMode: "ONSITE",
      payText: "8 - 10 LPA",
      applyBy: new Date(Date.now() + 20 * 86_400_000),
    },
  ];

  for (const job of demoJobs) {
    const existing = await prisma.opportunity.findFirst({
      where: { collegeId: college.id, title: job.title, employerName: job.employerName },
      select: { id: true },
    });
    if (existing) {
      await prisma.opportunity.update({
        where: { id: existing.id },
        data: {
          minScore: job.minScore ?? null,
          isOpen: true,
          applyBy: job.applyBy,
          requiredSkills: job.requiredSkills,
          companyId: job.companyId,
          employmentType: job.employmentType,
          experienceLevel: job.experienceLevel,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
        },
      });
    } else {
      await prisma.opportunity.create({
        data: { ...job, collegeId: college.id, isOpen: true },
      });
    }
  }

  /* ------------------------------------------- career catalogue and resources */
  // The catalogue lives in one JSON file so the app and the seed share it.
  const catalogue = JSON.parse(
    readFileSync(resolve(process.cwd(), "src/lib/career/catalogue.json"), "utf8"),
  ) as {
    sources: {
      key: string;
      name: string;
      publisher: string;
      url: string;
      publishedAt: string | null;
      scope: string;
      note: string;
    }[];
    resources: {
      slug: string;
      title: string;
      provider: string;
      topic: string;
      level: string;
      url: string;
      free: boolean | null;
      description: string;
      verifiedAt: string;
    }[];
    roles: {
      slug: string;
      name: string;
      domain: string;
      summary: string;
      entryPath: string;
      requiredSkills: string[];
      softSkills: string[];
      tools: string[];
      certifications: string[];
      projects: string[];
      education: string;
      relatedRoles: string[];
      futureOutlook: string;
      outlookNote: string;
      outlookHorizon: string | null;
      source: string;
    }[];
  };

  const sourceIds = new Map<string, string>();
  for (const source of catalogue.sources) {
    const row = await prisma.careerTrendSource.upsert({
      where: { name: source.name },
      update: {
        publisher: source.publisher,
        url: source.url,
        publishedAt: source.publishedAt ? new Date(source.publishedAt) : null,
        scope: source.scope,
        note: source.note,
      },
      create: {
        name: source.name,
        publisher: source.publisher,
        url: source.url,
        publishedAt: source.publishedAt ? new Date(source.publishedAt) : null,
        scope: source.scope,
        note: source.note,
      },
      select: { id: true },
    });
    sourceIds.set(source.key, row.id);
  }

  for (const resource of catalogue.resources) {
    await prisma.learningResource.upsert({
      where: { slug: resource.slug },
      update: {
        title: resource.title,
        provider: resource.provider,
        topic: resource.topic,
        level: resource.level,
        url: resource.url,
        free: resource.free,
        description: resource.description,
        verifiedAt: new Date(resource.verifiedAt),
      },
      create: {
        slug: resource.slug,
        title: resource.title,
        provider: resource.provider,
        topic: resource.topic,
        level: resource.level,
        url: resource.url,
        free: resource.free,
        description: resource.description,
        verifiedAt: new Date(resource.verifiedAt),
      },
    });
  }

  // The catalogue owns this table: drop links that were removed from the file.
  await prisma.learningResource.deleteMany({
    where: { slug: { notIn: catalogue.resources.map((resource) => resource.slug) } },
  });

  for (const role of catalogue.roles) {
    const data = {
      name: role.name,
      domain: role.domain,
      summary: role.summary,
      entryPath: role.entryPath,
      requiredSkills: role.requiredSkills,
      softSkills: role.softSkills,
      tools: role.tools,
      certifications: role.certifications,
      projects: role.projects,
      education: role.education,
      relatedRoles: role.relatedRoles,
      futureOutlook: role.futureOutlook,
      outlookNote: role.outlookNote,
      outlookHorizon: role.outlookHorizon,
      sourceId: sourceIds.get(role.source) ?? null,
    };
    await prisma.careerRole.upsert({
      where: { slug: role.slug },
      update: data,
      create: { slug: role.slug, ...data },
    });
  }

  const platformHash = await hash(DEMO.platformPassword, ARGON2_OPTIONS);
  await prisma.user.upsert({
    where: { email: DEMO.platformEmail },
    update: {
      passwordHash: platformHash,
      role: "PLATFORM_ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
    create: {
      email: DEMO.platformEmail,
      passwordHash: platformHash,
      role: "PLATFORM_ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });

  console.log(`
UniBridge demo accounts (local only)
------------------------------------
College ID : ${DEMO.collegeCode}  (Calcutta Institute of Technology)

Student        ${DEMO.studentId}  /  ${DEMO.studentPassword}
College staff  ${DEMO.staffId}  /  ${DEMO.staffPassword}
Platform admin ${DEMO.platformEmail}  /  ${DEMO.platformPassword}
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
