import "server-only";

import { prisma } from "@/lib/db";
import { addDays, daysBetween, shortDate, startOfDay } from "@/lib/student/dates";

export type OverviewStat = { key: string; label: string; value: number; hint: string };

export type CollegeOverview = {
  college: { name: string; code: string | null; city: string | null };
  stats: OverviewStat[];
  library: { titles: number; inStock: number; outOfStock: number; overdue: number };
  departmentScores: { department: string; score: number; students: number }[];
  placementDrives: {
    id: string;
    company: string;
    title: string;
    applications: number;
    closingOn: string | null;
    daysLeft: number | null;
  }[];
  needsAttention: {
    userId: string;
    name: string;
    rollNumber: string;
    department: string | null;
    submittedOn: string;
  }[];
};

const round = (value: number) => Math.round(value * 10) / 10;

export async function getCollegeOverview(collegeId: string): Promise<CollegeOverview> {
  const today = startOfDay();
  const weekAgo = addDays(today, -7);
  const monthAgo = addDays(today, -30);

  const [
    college,
    approvedStudents,
    pendingStudents,
    weeklyActiveRows,
    openDrives,
    placedRows,
    titles,
    inStockRows,
    outOfStockTitles,
    overdue,
    attempts,
    drives,
    pendingList,
  ] = await Promise.all([
    prisma.college.findUnique({
      where: { id: collegeId },
      select: { name: true, code: true, city: true },
    }),
    prisma.student.count({ where: { collegeId, collegeApproved: true } }),
    prisma.student.count({ where: { collegeId, collegeApproved: false } }),
    prisma.testAttempt.findMany({
      where: {
        submittedAt: { not: null },
        testDate: { gte: weekAgo },
        student: { collegeId },
      },
      select: { studentId: true },
      distinct: ["studentId"],
    }),
    prisma.opportunity.count({ where: { collegeId, isOpen: true } }),
    prisma.application.findMany({
      where: {
        opportunity: { collegeId },
        status: { in: ["OFFERED", "JOINED"] },
      },
      select: { studentId: true },
      distinct: ["studentId"],
    }),
    prisma.book.count({ where: { collegeId, deletedAt: null } }),
    prisma.book.aggregate({
      where: { collegeId, deletedAt: null },
      _sum: { availableCopies: true },
    }),
    prisma.book.count({ where: { collegeId, deletedAt: null, availableCopies: 0 } }),
    prisma.bookIssue.count({
      where: { book: { collegeId }, returnedAt: null, dueOn: { lt: today } },
    }),
    prisma.testAttempt.findMany({
      where: {
        submittedAt: { not: null },
        testDate: { gte: monthAgo },
        student: { collegeId },
      },
      select: {
        score: true,
        total: true,
        student: { select: { department: true } },
      },
    }),
    prisma.opportunity.findMany({
      where: { collegeId, isOpen: true },
      orderBy: [{ applyBy: "asc" }, { createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        title: true,
        employerName: true,
        applyBy: true,
        _count: { select: { applications: true } },
      },
    }),
    prisma.student.findMany({
      where: { collegeId, collegeApproved: false },
      orderBy: { createdAt: "asc" },
      take: 5,
      select: {
        userId: true,
        fullName: true,
        rollNumber: true,
        department: true,
        createdAt: true,
      },
    }),
  ]);

  const byDepartment = new Map<string, number[]>();
  for (const attempt of attempts) {
    const department = attempt.student.department;
    if (!department || attempt.score === null || attempt.total <= 0) continue;
    const list = byDepartment.get(department) ?? [];
    list.push((attempt.score / attempt.total) * 100);
    byDepartment.set(department, list);
  }

  const departmentScores = [...byDepartment.entries()]
    .map(([department, scores]) => ({
      department,
      score: round(scores.reduce((sum, value) => sum + value, 0) / scores.length),
      students: 0,
    }))
    .sort((a, b) => b.score - a.score);

  const spread = await prisma.student.groupBy({
    by: ["department"],
    where: { collegeId, collegeApproved: true },
    _count: { _all: true },
  });
  for (const row of departmentScores) {
    row.students = spread.find((item) => item.department === row.department)?._count._all ?? 0;
  }

  const available = inStockRows._sum.availableCopies ?? 0;

  return {
    college: college ?? { name: "College", code: null, city: null },
    stats: [
      {
        key: "students",
        label: "Approved students",
        value: approvedStudents,
        hint: `${pendingStudents} waiting for verification`,
      },
      {
        key: "active",
        label: "Active this week",
        value: weeklyActiveRows.length,
        hint: approvedStudents > 0 ? `${Math.round((weeklyActiveRows.length / approvedStudents) * 100)}% of the roster` : "No students yet",
      },
      { key: "drives", label: "Open placement drives", value: openDrives, hint: "Accepting applications" },
      { key: "placed", label: "Students placed", value: placedRows.length, hint: "Offers and joiners" },
    ],
    library: {
      titles,
      inStock: available,
      outOfStock: outOfStockTitles,
      overdue,
    },
    departmentScores,
    placementDrives: drives.map((drive) => ({
      id: drive.id,
      company: drive.employerName,
      title: drive.title,
      applications: drive._count.applications,
      closingOn: drive.applyBy ? shortDate(drive.applyBy) : null,
      daysLeft: drive.applyBy ? daysBetween(today, drive.applyBy) : null,
    })),
    needsAttention: pendingList.map((student) => ({
      userId: student.userId,
      name: student.fullName,
      rollNumber: student.rollNumber,
      department: student.department,
      submittedOn: shortDate(student.createdAt),
    })),
  };
}
