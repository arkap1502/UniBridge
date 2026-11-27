import "server-only";

import { prisma } from "@/lib/db";
import { addDays, isoDate, shortDate, startOfDay, startOfWeek, weekdayShort } from "@/lib/student/dates";

export type ScorePoint = { date: string; label: string; score: number | null };

export type TopicMasteryRow = {
  topic: string;
  score: number;
  attempted: number;
  correct: number;
};

export type ProgressSummary = {
  student: {
    fullName: string;
    rollNumber: string;
    department: string | null;
    course: string | null;
    domain: string;
    college: string;
  };
  streakDays: number;
  testsTaken: number;
  averageScore: number | null;
  bestScore: number | null;
  average30Days: number | null;
  scoreTrend: ScorePoint[];
  weeklyPractice: { label: string; value: number }[];
  practiceTotalMinutes: number;
  topicMastery: TopicMasteryRow[];
  milestones: { title: string; detail: string; achieved: boolean }[];
};

type AttemptWithAnswers = {
  score: number | null;
  total: number;
  durationSec: number | null;
  submittedAt: Date | null;
  testDate: Date;
  answers: {
    isCorrect: boolean;
    question: { topic: { name: string } | null };
  }[];
};

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** Consecutive submitted-test days ending today (or yesterday if today is still open). */
function streakOf(dates: Date[], today: Date): number {
  const seen = new Set(dates.map((date) => isoDate(date)));
  const yesterday = addDays(today, -1);
  let cursor = seen.has(isoDate(today)) ? today : seen.has(isoDate(yesterday)) ? yesterday : null;
  if (!cursor) return 0;

  let streak = 0;
  while (seen.has(isoDate(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export async function getProgressSummary(userId: string): Promise<ProgressSummary> {
  const now = new Date();
  const today = startOfDay(now);
  const windowStart = addDays(today, -29);
  const masteryStart = addDays(today, -59);

  const [student, attempts] = await Promise.all([
    prisma.student.findUnique({
      where: { userId },
      include: { college: { select: { name: true } } },
    }),
    prisma.testAttempt.findMany({
      where: { studentId: userId, submittedAt: { not: null }, testDate: { gte: masteryStart } },
      orderBy: { testDate: "asc" },
      include: {
        answers: { include: { question: { include: { topic: { select: { name: true } } } } } },
      },
    }),
  ]);

  if (!student) {
    return {
      student: {
        fullName: "Student",
        rollNumber: "",
        department: null,
        course: null,
        domain: "Information Technology",
        college: "UniBridge",
      },
      streakDays: 0,
      testsTaken: 0,
      averageScore: null,
      bestScore: null,
      average30Days: null,
      scoreTrend: [],
      weeklyPractice: [],
      practiceTotalMinutes: 0,
      topicMastery: [],
      milestones: [],
    };
  }

  const submitted = attempts.filter((attempt) => attempt.submittedAt !== null) as AttemptWithAnswers[];
  const percentages = submitted
    .filter((attempt) => attempt.score !== null && attempt.total > 0)
    .map((attempt) => Math.round(((attempt.score ?? 0) / attempt.total) * 100));

  const last30 = submitted.filter((attempt) => attempt.testDate >= windowStart);

  /* Seven-day score trend, Monday-first, with gaps kept as null. */
  const last7Start = addDays(today, -6);
  const byDate = new Map<string, number[]>();
  for (const attempt of submitted) {
    if (attempt.testDate < last7Start || attempt.total === 0 || attempt.score === null) continue;
    const key = isoDate(attempt.testDate);
    const list = byDate.get(key) ?? [];
    list.push(Math.round((attempt.score / attempt.total) * 100));
    byDate.set(key, list);
  }

  const scoreTrend: ScorePoint[] = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(last7Start, index);
    const key = isoDate(date);
    const dayScores = byDate.get(key);
    return {
      date: key,
      label: weekdayShort(date),
      score: dayScores && dayScores.length > 0 ? average(dayScores) : null,
    };
  });

  /* Practice minutes per day of the current (Monday-first) week. */
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);
  const minutesByDay = new Map<string, number>();
  for (const attempt of submitted) {
    if (attempt.testDate < weekStart || attempt.testDate > weekEnd) continue;
    const key = isoDate(attempt.testDate);
    const minutes = Math.round((attempt.durationSec ?? 0) / 60);
    minutesByDay.set(key, (minutesByDay.get(key) ?? 0) + minutes);
  }
  const weeklyPractice = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    return { label: weekdayShort(date), value: minutesByDay.get(isoDate(date)) ?? 0 };
  });
  const practiceTotalMinutes = weeklyPractice.reduce((sum, day) => sum + day.value, 0);

  /* Topic mastery from every answer in the last 60 days. */
  const byTopic = new Map<string, { correct: number; attempted: number }>();
  for (const attempt of submitted) {
    for (const answer of attempt.answers) {
      const topic = answer.question.topic?.name;
      if (!topic) continue;
      const row = byTopic.get(topic) ?? { correct: 0, attempted: 0 };
      row.attempted += 1;
      if (answer.isCorrect) row.correct += 1;
      byTopic.set(topic, row);
    }
  }
  const topicMastery: TopicMasteryRow[] = [...byTopic.entries()]
    .map(([topic, row]) => ({
      topic,
      attempted: row.attempted,
      correct: row.correct,
      score: Math.round((row.correct / row.attempted) * 100),
    }))
    .sort((a, b) => a.score - b.score);

  const streakDays = streakOf(
    submitted.map((attempt) => attempt.testDate),
    today,
  );
  const average30Days = average(
    last30
      .filter((attempt) => attempt.total > 0 && attempt.score !== null)
      .map((attempt) => Math.round(((attempt.score ?? 0) / attempt.total) * 100)),
  );
  const bestScore = percentages.length > 0 ? Math.max(...percentages) : null;
  const resume = await prisma.resume.findFirst({
    where: { studentId: userId, deletedAt: null },
    select: { _count: { select: { skills: true } } },
  });
  const weekScores = scoreTrend.flatMap((point) => (point.score === null ? [] : [point.score]));

  return {
    student: {
      fullName: student.fullName,
      rollNumber: student.rollNumber,
      department: student.department,
      course: student.course,
      domain: student.domain ?? "Information Technology",
      college: student.college.name,
    },
    streakDays,
    testsTaken: submitted.length,
    averageScore: average(percentages),
    bestScore,
    average30Days,
    scoreTrend,
    weeklyPractice,
    practiceTotalMinutes,
    topicMastery,
    milestones: [
      {
        title: "7-day streak",
        detail: streakDays >= 7 ? `${streakDays} days in a row` : `${streakDays} of 7 days`,
        achieved: streakDays >= 7,
      },
      {
        title: "Score above 80% for a week",
        detail:
          weekScores.length > 0 ? `Week average ${average(weekScores) ?? 0}%` : "No tests yet this week",
        achieved: (average(weekScores) ?? 0) >= 80,
      },
      {
        title: "Practise on 5 days this week",
        detail: `${weeklyPractice.filter((day) => day.value > 0).length} of 5 days`,
        achieved: weeklyPractice.filter((day) => day.value > 0).length >= 5,
      },
      {
        title: "Resume ready for placements",
        detail:
          (resume?._count.skills ?? 0) >= 3
            ? "Skills and projects filled in"
            : "Add at least three skills",
        achieved: (resume?._count.skills ?? 0) >= 3,
      },
    ],
  };
}

export type TestHistoryRow = {
  id: string;
  date: string;
  label: string;
  score: number | null;
  total: number;
  percentage: number | null;
  focusTopic: string | null;
  durationMinutes: number | null;
};

/** Newest first; `limit` capped at 30. */
export async function getTestHistory(userId: string, limit = 10): Promise<TestHistoryRow[]> {
  const rows = await prisma.testAttempt.findMany({
    where: { studentId: userId, submittedAt: { not: null } },
    orderBy: { testDate: "desc" },
    take: Math.min(Math.max(limit, 1), 30),
    include: {
      answers: { include: { question: { include: { topic: { select: { name: true } } } } } },
    },
  });

  return rows.map((row) => {
    const counts = new Map<string, number>();
    for (const answer of row.answers) {
      const topic = answer.question.topic?.name;
      if (!topic) continue;
      counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
    const focusTopic =
      [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

    return {
      id: row.id,
      date: isoDate(row.testDate),
      label: shortDate(row.testDate),
      score: row.score,
      total: row.total,
      percentage:
        row.score !== null && row.total > 0 ? Math.round((row.score / row.total) * 100) : null,
      focusTopic,
      durationMinutes: row.durationSec ? Math.round(row.durationSec / 60) : null,
    };
  });
}
