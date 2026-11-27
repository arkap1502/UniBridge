import "server-only";

import { prisma } from "@/lib/db";
import { addDays, startOfDay } from "@/lib/student/dates";

/**
 * Demo content for a college: question bank, courses, library, placements and
 * a filled-in resume for one student. Runs only when the data is missing, so it
 * is safe to call on every demo sign-in.
 */

type SeedQuestion = {
  topic: string;
  body: string;
  options: [string, string, string, string];
  correct: "a" | "b" | "c" | "d";
  explanation: string;
  difficulty: 1 | 2 | 3;
};

export const DEMO_DOMAIN = "Information Technology";

const QUESTIONS: SeedQuestion[] = [
  {
    topic: "SQL joins",
    body: "Which join returns every row from the left table, plus matches from the right table?",
    options: ["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN"],
    correct: "b",
    explanation: "LEFT JOIN keeps all left rows and fills NULLs where the right table has no match.",
    difficulty: 1,
  },
  {
    topic: "SQL joins",
    body: "A table has 4 rows and another has 3. What is the maximum size of a CROSS JOIN?",
    options: ["7 rows", "12 rows", "4 rows", "3 rows"],
    correct: "b",
    explanation: "A cross join pairs every row with every row: 4 × 3 = 12.",
    difficulty: 1,
  },
  {
    topic: "SQL joins",
    body: "Which clause filters rows after grouping?",
    options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
    correct: "b",
    explanation: "WHERE filters rows before grouping; HAVING filters the grouped result.",
    difficulty: 2,
  },
  {
    topic: "SQL joins",
    body: "Two tables share a column name. What does USING(col) do in a join?",
    options: [
      "Joins on that column and shows it once",
      "Renames the column",
      "Deletes duplicate rows",
      "Creates an index",
    ],
    correct: "a",
    explanation: "USING is shorthand for an equality join on that column and merges it in the output.",
    difficulty: 2,
  },
  {
    topic: "SQL joins",
    body: "Which join keeps rows that have no match on either side?",
    options: ["INNER JOIN", "LEFT JOIN", "FULL OUTER JOIN", "CROSS JOIN"],
    correct: "c",
    explanation: "FULL OUTER JOIN returns unmatched rows from both tables.",
    difficulty: 2,
  },
  {
    topic: "SQL joins",
    body: "A LEFT JOIN with a WHERE filter on the right table behaves most like which join?",
    options: ["INNER JOIN", "CROSS JOIN", "SELF JOIN", "FULL OUTER JOIN"],
    correct: "a",
    explanation: "The filter drops the NULL-extended rows, leaving only matches.",
    difficulty: 3,
  },
  {
    topic: "Normalisation",
    body: "First normal form (1NF) mainly requires that a table has…",
    options: [
      "Atomic values in every column",
      "No transitive dependencies",
      "A surrogate primary key",
      "One row per department",
    ],
    correct: "a",
    explanation: "1NF removes repeating groups by making every column value atomic.",
    difficulty: 1,
  },
  {
    topic: "Normalisation",
    body: "Second normal form (2NF) removes which kind of dependency?",
    options: [
      "Transitive dependencies",
      "Multivalued dependencies",
      "Partial dependencies on part of a key",
      "Join dependencies",
    ],
    correct: "c",
    explanation: "2NF requires every non-key column to depend on the whole composite key.",
    difficulty: 2,
  },
  {
    topic: "Python basics",
    body: "What is the result of 3 // 2 in Python 3?",
    options: ["1", "1.5", "2", "0"],
    correct: "a",
    explanation: "// is floor division, so 3 // 2 is 1.",
    difficulty: 1,
  },
  {
    topic: "Python basics",
    body: "Which structure is best for counting how often each value appears?",
    options: ["list", "tuple", "dict", "set"],
    correct: "c",
    explanation: "A dict maps each value to its count in one pass.",
    difficulty: 1,
  },
  {
    topic: "Operating systems",
    body: "Which scheduling policy can starve long-running jobs?",
    options: [
      "First come, first served",
      "Shortest job first",
      "Round robin",
      "Priority aging",
    ],
    correct: "b",
    explanation: "Short jobs keep arriving, so a long job may never be picked.",
    difficulty: 2,
  },
  {
    topic: "Operating systems",
    body: "What does a page fault mean?",
    options: [
      "The disk is full",
      "The page is corrupted",
      "The page is not in memory",
      "The process crashed",
    ],
    correct: "c",
    explanation: "The referenced page is not resident, so the OS loads it from disk.",
    difficulty: 2,
  },
  {
    topic: "Data structures",
    body: "Which structure gives O(1) average lookup by key?",
    options: ["Linked list", "Hash map", "Stack", "Queue"],
    correct: "b",
    explanation: "A hash map computes the bucket from the key, so the average lookup is constant time.",
    difficulty: 1,
  },
  {
    topic: "Data structures",
    body: "A stack returns items in which order?",
    options: ["FIFO", "Priority", "LIFO", "Random"],
    correct: "c",
    explanation: "A stack is last in, first out.",
    difficulty: 1,
  },
  {
    topic: "Networking",
    body: "Which layer does TCP belong to?",
    options: ["Application", "Transport", "Network", "Link"],
    correct: "b",
    explanation: "TCP is a transport-layer protocol; IP is the network layer.",
    difficulty: 2,
  },
  {
    topic: "Networking",
    body: "What does DNS do?",
    options: [
      "Maps domain names to IP addresses",
      "Encrypts traffic",
      "Assigns MAC addresses",
      "Routes packets between networks",
    ],
    correct: "a",
    explanation: "DNS resolves human-readable names to addresses.",
    difficulty: 1,
  },
];

const COURSES = [
  {
    title: "Joins, step by step",
    description: "Six short lessons that take you from INNER JOIN to full outer joins.",
    tag: "SQL",
    level: "Core",
    department: "Computer Science",
    videos: [
      ["Why joins exist", 240],
      ["INNER and OUTER", 300],
      ["Many-to-many, solved", 330],
      ["Left, right and full joins", 300],
      ["Join puzzles", 420],
      ["Joins in real reports", 360],
    ] as [string, number][],
  },
  {
    title: "Window functions without fear",
    description: "Ranking, running totals and partitioned aggregates with clear examples.",
    tag: "SQL",
    level: "Advanced",
    department: "Computer Science",
    videos: [
      ["What a window is", 300],
      ["ROW_NUMBER and RANK", 360],
      ["Running totals", 330],
      ["PARTITION BY in reports", 420],
    ] as [string, number][],
  },
  {
    title: "Python for data work",
    description: "Lists, dictionaries and files — the parts you actually use on the job.",
    tag: "Python",
    level: "Core",
    department: "Computer Science",
    videos: [
      ["Lists and slicing", 300],
      ["Dictionaries in anger", 330],
      ["Reading CSV files", 360],
      ["Cleaning messy data", 420],
    ] as [string, number][],
  },
  {
    title: "Forms that don't fight back",
    description: "Accessible form patterns for placements and campus projects.",
    tag: "Web",
    level: "Core",
    department: "Computer Science",
    videos: [
      ["Labels and errors", 300],
      ["Validation that helps", 360],
      ["Submitting safely", 300],
    ] as [string, number][],
  },
];

const BOOKS = [
  { title: "Database System Concepts", author: "Silberschatz", category: "Computer Science", shelf: "CS-04", total: 8, available: 6, isbn: "9780078022159" },
  { title: "Clean Code", author: "Robert C. Martin", category: "Computer Science", shelf: "CS-06", total: 4, available: 1, isbn: "9780132350884" },
  { title: "Head First SQL", author: "Lynn Beighley", category: "Computer Science", shelf: "CS-09", total: 5, available: 3, isbn: "9780596526849" },
  { title: "Designing Data-Intensive Applications", author: "Martin Kleppmann", category: "Computer Science", shelf: "CS-04", total: 3, available: 0, isbn: "9781449373320" },
  { title: "Python Crash Course", author: "Eric Matthes", category: "Computer Science", shelf: "CS-11", total: 6, available: 4, isbn: "9781593279288" },
  { title: "The Pragmatic Programmer", author: "Hunt & Thomas", category: "Computer Science", shelf: "CS-07", total: 4, available: 2, isbn: "9780135957059" },
  { title: "Statistics for Engineers", author: "Navidi", category: "Mathematics", shelf: "MA-02", total: 5, available: 5, isbn: "9781259550638" },
  { title: "Principles of Management", author: "Koontz", category: "Management", shelf: "MG-01", total: 6, available: 4, isbn: "9780071326490" },
];

const OPPORTUNITIES = [
  {
    employerName: "Acme Tech",
    type: "INTERNSHIP",
    title: "SW Developer Intern",
    description:
      "Work with the product team on web features, fix bugs and learn how real software is shipped. Mentoring is provided, and the internship converts for strong performers.",
    domain: DEMO_DOMAIN,
    requiredSkills: ["Python", "SQL", "Git"],
    minScore: 75,
    location: "Kolkata",
    workMode: "HYBRID",
    payText: "₹25,000 / month",
    applyInDays: 3,
  },
  {
    employerName: "Nova Analytics",
    type: "JOB",
    title: "Junior Data Analyst",
    description:
      "Turn messy operational data into weekly reports. You will write SQL daily, build dashboards and present findings to a small product team.",
    domain: DEMO_DOMAIN,
    requiredSkills: ["SQL", "Python", "Excel"],
    minScore: 70,
    location: "Remote",
    workMode: "REMOTE",
    payText: "₹6.5 LPA",
    applyInDays: 10,
  },
  {
    employerName: "BrightEd",
    type: "INTERNSHIP",
    title: "IT Support Trainee",
    description:
      "Shadow the IT desk, resolve classroom hardware issues and maintain the student device register.",
    domain: DEMO_DOMAIN,
    requiredSkills: ["Windows", "Communication"],
    minScore: null,
    location: "Salt Lake",
    workMode: "ONSITE",
    payText: "₹12,000 / month",
    applyInDays: 2,
  },
  {
    employerName: "Orion Systems",
    type: "INTERNSHIP",
    title: "Backend Intern",
    description:
      "Build and test API endpoints for a logistics dashboard. You will pair with a senior engineer twice a week.",
    domain: DEMO_DOMAIN,
    requiredSkills: ["Node.js", "SQL"],
    minScore: 65,
    location: "Remote",
    workMode: "REMOTE",
    payText: "₹20,000 / month",
    applyInDays: 8,
  },
  {
    employerName: "Meridian Health",
    type: "JOB",
    title: "Health Records Analyst",
    description:
      "Maintain patient record quality checks and produce monthly department summaries from the hospital system.",
    domain: "Medical",
    requiredSkills: ["Excel", "Data entry"],
    minScore: 60,
    location: "Kolkata",
    workMode: "ONSITE",
    payText: "₹5.2 LPA",
    applyInDays: 15,
  },
];

const ATTEMPT_SCORES = [74, 63, 91, 78, 74, 86];

/**
 * Seeds a college's demo content and one student's history. Every step is
 * skipped when the data already exists, so it is safe to call on sign-in.
 */
export async function ensureStudentContent(params: {
  collegeId: string;
  studentId: string;
}): Promise<void> {
  const { collegeId, studentId } = params;

  await prisma.student.updateMany({
    where: { userId: studentId, domain: null },
    data: { domain: DEMO_DOMAIN },
  });

  /* -------- question bank */
  const questionCount = await prisma.question.count({ where: { domain: DEMO_DOMAIN } });
  if (questionCount === 0) {
    for (const question of QUESTIONS) {
      const topic = await prisma.topic.upsert({
        where: { domain_name: { domain: DEMO_DOMAIN, name: question.topic } },
        create: { domain: DEMO_DOMAIN, name: question.topic },
        update: {},
      });
      await prisma.question.upsert({
        where: { domain_body: { domain: DEMO_DOMAIN, body: question.body } },
        create: {
          domain: DEMO_DOMAIN,
          topicId: topic.id,
          body: question.body,
          options: question.options.map((text, index) => ({
            id: ["a", "b", "c", "d"][index],
            text,
          })),
          correctOption: question.correct,
          explanation: question.explanation,
          difficulty: question.difficulty,
          collegeId,
        },
        update: {},
      });
    }
  }

  /* -------- courses and videos */
  const courseCount = await prisma.course.count({ where: { collegeId } });
  if (courseCount === 0) {
    for (const course of COURSES) {
      const created = await prisma.course.create({
        data: {
          collegeId,
          department: course.department,
          domain: DEMO_DOMAIN,
          title: course.title,
          description: course.description,
          tag: course.tag,
          level: course.level,
        },
      });
      await prisma.video.createMany({
        data: course.videos.map(([title, durationSec], position) => ({
          courseId: created.id,
          title,
          storageKey: `demo/${created.id}/${position}.mp4`,
          durationSec,
          position,
          mimeType: "video/mp4",
          scanStatus: "CLEAN",
        })),
      });
    }

    // Give the demo student a believable amount of watch history.
    const videos = await prisma.video.findMany({
      where: { course: { collegeId } },
      orderBy: [{ courseId: "asc" }, { position: "asc" }],
      select: { id: true, durationSec: true, position: true, course: { select: { title: true } } },
    });
    const watched = videos.filter(
      (video) =>
        (video.course.title === "Joins, step by step" && video.position < 4) ||
        (video.course.title === "Python for data work" && video.position < 3),
    );
    if (watched.length > 0) {
      await prisma.videoProgress.createMany({
        data: watched.map((video) => ({
          studentId,
          videoId: video.id,
          secondsWatched: video.durationSec ?? 0,
          completed: true,
        })),
        skipDuplicates: true,
      });
    }
  }

  /* -------- library */
  const bookCount = await prisma.book.count({ where: { collegeId } });
  if (bookCount === 0) {
    for (const book of BOOKS) {
      const category = await prisma.bookCategory.upsert({
        where: { collegeId_name: { collegeId, name: book.category } },
        create: { collegeId, name: book.category },
        update: {},
      });
      await prisma.book.create({
        data: {
          collegeId,
          categoryId: category.id,
          title: book.title,
          author: book.author,
          isbn: book.isbn,
          shelfLocation: book.shelf,
          totalCopies: book.total,
          availableCopies: book.available,
          language: "English",
        },
      });
    }
  }

  const activeIssues = await prisma.bookIssue.count({ where: { studentId, returnedAt: null } });
  if (activeIssues === 0) {
    const [firstBook, secondBook] = await prisma.book.findMany({
      where: { collegeId, availableCopies: { gt: 0 } },
      orderBy: { title: "asc" },
      take: 2,
    });
    if (firstBook) {
      await prisma.bookIssue.create({
        data: { bookId: firstBook.id, studentId, dueOn: addDays(startOfDay(), 2) },
      });
      await prisma.book.update({
        where: { id: firstBook.id },
        data: { availableCopies: { decrement: 1 } },
      });
    }
    if (secondBook) {
      await prisma.bookIssue.create({
        data: { bookId: secondBook.id, studentId, dueOn: addDays(startOfDay(), -3) },
      });
      await prisma.book.update({
        where: { id: secondBook.id },
        data: { availableCopies: { decrement: 1 } },
      });
    }
  }

  /* -------- placements */
  const jobCount = await prisma.opportunity.count({ where: { collegeId } });
  if (jobCount === 0) {
    for (const job of OPPORTUNITIES) {
      await prisma.opportunity.create({
        data: {
          collegeId,
          employerName: job.employerName,
          type: job.type,
          title: job.title,
          description: job.description,
          domain: job.domain,
          requiredSkills: job.requiredSkills,
          minScore: job.minScore,
          graduationYear: null,
          location: job.location,
          workMode: job.workMode,
          payText: job.payText,
          applyBy: addDays(startOfDay(), job.applyInDays),
          isOpen: true,
        },
      });
    }
  }

  const applicationCount = await prisma.application.count({ where: { studentId } });
  if (applicationCount === 0) {
    const jobs = await prisma.opportunity.findMany({
      where: { collegeId },
      orderBy: { createdAt: "asc" },
      take: 3,
    });
    const statuses = ["SHORTLISTED", "INTERVIEW", "APPLIED"];
    for (const [index, job] of jobs.entries()) {
      await prisma.application.create({
        data: {
          opportunityId: job.id,
          studentId,
          status: statuses[index] ?? "APPLIED",
          resumePdfKey: `resumes/${studentId}/demo.pdf`,
          matchScoreAtApply: Math.min(95, 70 + index * 7),
          coverNote:
            index === 0
              ? "I built a small reporting dashboard in my last internship and would love to do it here."
              : null,
        },
      });
    }
  }

  /* -------- resume */
  const resume = await prisma.resume.findFirst({ where: { studentId } });
  if (!resume) {
    await prisma.resume.create({
      data: {
        studentId,
        headline: "B.Tech Computer Science · 2028",
        summary:
          "Third-year Computer Science student who likes turning messy data into clear answers. Comfortable with Python, SQL and Git; currently building web features for a campus startup.",
        education: {
          create: [
            {
              institution: "Calcutta Institute of Technology",
              degree: "B.Tech",
              field: "Computer Science",
              startYear: 2024,
              endYear: 2028,
              grade: "CGPA 8.4 / 10",
              position: 0,
            },
          ],
        },
        experience: {
          create: [
            {
              organisation: "BrightEd",
              role: "Web Development Intern",
              startDate: "Jun 2025",
              endDate: "Aug 2025",
              description:
                "Built three dashboard screens in React used by 400+ students and cut report load time from 4.2s to 1.1s with memoised SQL queries.",
              position: 0,
            },
          ],
        },
        projects: {
          create: [
            {
              title: "CampusBus",
              description: "Live bus timings for 1,200 students with a role-based admin panel.",
              link: "https://github.com/example/campusbus",
              position: 0,
            },
            {
              title: "Result Analyser",
              description: "Department-wise score trends from five years of result PDFs.",
              position: 1,
            },
          ],
        },
        skills: {
          create: ["Python", "SQL", "Git", "React", "Data analysis", "Problem solving"].map(
            (skill, position) => ({ skill, position }),
          ),
        },
        certificates: {
          create: [
            { title: "Google Data Analytics", issuer: "Google", issuedOn: "2025", position: 0 },
            { title: "NPTEL DBMS — Elite", issuer: "NPTEL", issuedOn: "2025", position: 1 },
          ],
        },
      },
    });
  }

  /* -------- test history */
  const attemptCount = await prisma.testAttempt.count({ where: { studentId } });
  if (attemptCount === 0) {
    const questions = await prisma.question.findMany({
      where: { domain: DEMO_DOMAIN, active: true },
      select: { id: true, correctOption: true },
    });
    if (questions.length > 0) {
      const today = startOfDay();
      for (const [index, percentage] of ATTEMPT_SCORES.entries()) {
        const day = addDays(today, -(ATTEMPT_SCORES.length - index));
        const picked = questions.slice(0, 10);
        const correct = Math.round((percentage / 100) * picked.length);
        await prisma.testAttempt.create({
          data: {
            studentId,
            domain: DEMO_DOMAIN,
            testDate: day,
            questionIds: picked.map((question) => question.id),
            score: correct,
            total: picked.length,
            durationSec: 420 + index * 30,
            startedAt: day,
            submittedAt: addDays(day, 0),
            answers: {
              create: picked.map((question, position) => ({
                questionId: question.id,
                chosen: position < correct ? question.correctOption : null,
                isCorrect: position < correct,
              })),
            },
          },
        });
      }

      await prisma.student.update({
        where: { userId: studentId },
        data: {
          streakDays: ATTEMPT_SCORES.length,
          avgScore30d:
            Math.round(
              (ATTEMPT_SCORES.reduce((sum, value) => sum + value, 0) / ATTEMPT_SCORES.length) * 100,
            ) / 100,
        },
      });
    }
  }

  /* -------- notifications */
  const notificationCount = await prisma.notification.count({ where: { userId: studentId } });
  if (notificationCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: studentId,
          kind: "APPLICATION",
          title: "Acme Tech shortlisted you",
          body: "Technical interview scheduled for the week of 24 Nov.",
          link: "/applications",
        },
        {
          userId: studentId,
          kind: "LIBRARY",
          title: "A library book is overdue",
          body: "Return Clean Code to the library desk to avoid a fine.",
          link: "/library",
        },
        {
          userId: studentId,
          kind: "PLACEMENT",
          title: "New role matched at 92%",
          body: "SW Developer Intern at Acme Tech closes in 3 days.",
          link: "/jobs",
        },
      ],
    });
  }
}
