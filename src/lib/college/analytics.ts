import "server-only";

import { prisma } from "@/lib/db";
import { addDays, startOfDay } from "@/lib/student/dates";

export type CollegeAnalytics = {
  stats: {
    averageScore: number | null;
    weeklyActivePercent: number;
    placementRate: number;
    courseCompletion: number;
    approvedStudents: number;
    weeklyActive: number;
    openDrives: number;
    placed: number;
  };
  departmentPerformance: { department: string; score: number; students: number }[];
  placementFunnel: { status: string; label: string; count: number; percent: number }[];
  skillDemand: { skill: string; drives: number; percent: number }[];
  engagementByYear: { label: string; value: number }[];
  courseCompletion: { courseId: string; title: string; started: number; completed: number; percent: number }[];
  insights: { key: string; title: string; body: string }[];
};

const round = (value: number) => Math.round(value);
const FUNNEL: { status: string; label: string }[] = [
  { status: "APPLIED", label: "Applied" },
  { status: "SHORTLISTED", label: "Shortlisted" },
  { status: "INTERVIEW", label: "Interviewed" },
  { status: "OFFERED", label: "Offered" },
  { status: "JOINED", label: "Placed" },
];

export async function getCollegeAnalytics(collegeId: string): Promise<CollegeAnalytics> {
  const today = startOfDay();
  const monthAgo = addDays(today, -30);
  const weekAgo = addDays(today, -7);

  const [approvedStudents, attempts, applications, opportunities, videoProgress] = await Promise.all([
    prisma.student.count({ where: { collegeId, collegeApproved: true } }),
    prisma.testAttempt.findMany({
      where: {
        submittedAt: { not: null },
        testDate: { gte: monthAgo },
        student: { collegeId },
      },
      select: {
        score: true,
        total: true,
        testDate: true,
        student: { select: { department: true, graduationYear: true } },
      },
    }),
    prisma.application.groupBy({
      by: ["status"],
      where: { opportunity: { collegeId } },
      _count: { _all: true },
    }),
    prisma.opportunity.findMany({
      where: { collegeId, isOpen: true },
      select: { id: true, requiredSkills: true },
    }),
    prisma.videoProgress.findMany({
      where: { video: { course: { collegeId } } },
      select: {
        completed: true,
        video: { select: { courseId: true, course: { select: { title: true } } } },
      },
    }),
  ]);

  /* -------- department performance and overall average */
  const byDepartment = new Map<string, number[]>();
  const allPercentages: number[] = [];
  const activeByYear = new Map<number, Set<string>>();

  for (const attempt of attempts) {
    if (attempt.score === null || attempt.total <= 0) continue;
    const percentage = (attempt.score / attempt.total) * 100;
    allPercentages.push(percentage);

    const department = attempt.student.department;
    if (department) {
      const list = byDepartment.get(department) ?? [];
      list.push(percentage);
      byDepartment.set(department, list);
    }
  }

  // Weekly active per graduation year (last 7 days).
  const weeklyRows = await prisma.testAttempt.findMany({
    where: {
      submittedAt: { not: null },
      testDate: { gte: weekAgo },
      student: { collegeId },
    },
    select: { student: { select: { userId: true, graduationYear: true } } },
  });
  for (const row of weeklyRows) {
    const year = row.student.graduationYear;
    if (year === null) continue;
    const set = activeByYear.get(year) ?? new Set<string>();
    set.add(row.student.userId);
    activeByYear.set(year, set);
  }

  const yearCounts = await prisma.student.groupBy({
    by: ["graduationYear"],
    where: { collegeId, collegeApproved: true, graduationYear: { not: null } },
    _count: { _all: true },
  });

  const departmentPerformance = [...byDepartment.entries()]
    .map(([department, scores]) => ({
      department,
      score: round(scores.reduce((sum, value) => sum + value, 0) / scores.length),
      students: 0,
    }))
    .sort((a, b) => b.score - a.score);

  /* -------- placement funnel */
  const statusCounts = new Map(applications.map((row) => [row.status, row._count._all]));
  const funnelTop = Math.max(
    1,
    FUNNEL.reduce((sum, stage) => sum + (statusCounts.get(stage.status) ?? 0), 0),
  );
  const placementFunnel = FUNNEL.map((stage) => {
    const count = statusCounts.get(stage.status) ?? 0;
    return { ...stage, count, percent: Math.round((count / funnelTop) * 100) };
  });

  /* -------- skills employers ask for */
  const skillCounts = new Map<string, number>();
  for (const job of opportunities) {
    for (const skill of new Set(job.requiredSkills.map((value) => value.trim()).filter(Boolean))) {
      skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
    }
  }
  const skillDemand = [...skillCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([skill, drives]) => ({
      skill,
      drives,
      percent: opportunities.length > 0 ? Math.round((drives / opportunities.length) * 100) : 0,
    }));

  /* -------- course completion */
  const perCourse = new Map<string, { title: string; started: number; completed: number }>();
  for (const row of videoProgress) {
    const course = row.video.course;
    const entry = perCourse.get(row.video.courseId) ?? {
      title: course.title,
      started: 0,
      completed: 0,
    };
    entry.started += 1;
    if (row.completed) entry.completed += 1;
    perCourse.set(row.video.courseId, entry);
  }
  const courseCompletion = [...perCourse.entries()]
    .map(([courseId, row]) => ({
      courseId,
      title: row.title,
      started: row.started,
      completed: row.completed,
      percent: row.started > 0 ? Math.round((row.completed / row.started) * 100) : 0,
    }))
    .sort((a, b) => b.started - a.started);

  const startedTotal = courseCompletion.reduce((sum, course) => sum + course.started, 0);
  const completedTotal = courseCompletion.reduce((sum, course) => sum + course.completed, 0);

  /* -------- department student counts */
  const spread = await prisma.student.groupBy({
    by: ["department"],
    where: { collegeId, collegeApproved: true },
    _count: { _all: true },
  });
  for (const row of departmentPerformance) {
    row.students = spread.find((item) => item.department === row.department)?._count._all ?? 0;
  }

  const placed = (statusCounts.get("OFFERED") ?? 0) + (statusCounts.get("JOINED") ?? 0);
  const weeklyActive = new Set(weeklyRows.map((row) => row.student.userId)).size;
  const averageScore =
    allPercentages.length > 0
      ? round(allPercentages.reduce((sum, value) => sum + value, 0) / allPercentages.length)
      : null;

  const engagementByYear = yearCounts
    .filter((row): row is typeof row & { graduationYear: number } => row.graduationYear !== null)
    .sort((a, b) => a.graduationYear - b.graduationYear)
    .map((row) => ({
      label: String(row.graduationYear),
      value:
        row._count._all > 0
          ? Math.round(((activeByYear.get(row.graduationYear)?.size ?? 0) / row._count._all) * 100)
          : 0,
    }));

  const weakest = departmentPerformance[departmentPerformance.length - 1];
  const weakestCourse = [...courseCompletion].sort((a, b) => a.percent - b.percent)[0];
  const waitingInterview = statusCounts.get("SHORTLISTED") ?? 0;

  return {
    stats: {
      averageScore,
      weeklyActivePercent:
        approvedStudents > 0 ? Math.round((weeklyActive / approvedStudents) * 100) : 0,
      placementRate:
        approvedStudents > 0 ? Math.round((placed / approvedStudents) * 100) : 0,
      courseCompletion:
        startedTotal > 0 ? Math.round((completedTotal / startedTotal) * 100) : 0,
      approvedStudents,
      weeklyActive,
      openDrives: opportunities.length,
      placed,
    },
    departmentPerformance,
    placementFunnel,
    skillDemand,
    engagementByYear,
    courseCompletion,
    insights: [
      {
        key: "weakest-department",
        title: weakest ? `Push ${weakest.department} scores` : "Add a practice set",
        body: weakest
          ? `${weakest.department} averages ${weakest.score}% across ${weakest.students} students. Two extra practice sets a week would close the gap.`
          : "Once students start daily tests, department comparisons appear here.",
      },
      {
        key: "weakest-course",
        title: "Publish shorter videos",
        body: weakestCourse
          ? `${weakestCourse.title} is finished by ${weakestCourse.percent}% of the students who start it. Short, practical clips perform better.`
          : "Upload a course video so you can compare completion across tracks.",
      },
      {
        key: "shortlist-follow-up",
        title: "Shortlist faster",
        body: `${waitingInterview} students are shortlisted and still waiting for an interview. Scheduling them lifts the placement rate.`,
      },
    ],
  };
}
