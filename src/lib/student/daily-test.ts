import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { addDays, isoDate, startOfDay } from "@/lib/student/dates";
import type { SubmitTestInput } from "@/lib/validation/student";

type QuestionOption = { id: string; text: string };

function parseOptions(value: unknown): QuestionOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const option = entry as { id?: unknown; text?: unknown };
    if (typeof option.id !== "string" || typeof option.text !== "string") return [];
    return [{ id: option.id, text: option.text }];
  });
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    const current = copy[index] as T;
    copy[index] = copy[swap] as T;
    copy[swap] = current;
  }
  return copy;
}

const QUESTIONS_PER_TEST = 10;

export type DailyTestQuestion = {
  id: string;
  topic: string | null;
  prompt: string;
  options: QuestionOption[];
};

export type DailyTest = {
  attemptId: string;
  date: string;
  domain: string;
  total: number;
  submitted: boolean;
  secondsLeft: number | null;
  questions: DailyTestQuestion[];
  result: {
    score: number;
    total: number;
    percentage: number;
    answers: { questionId: string; chosen: string | null; isCorrect: boolean; correctOption: string; explanation: string | null }[];
  } | null;
};

async function recentQuestionIds(userId: string): Promise<Set<string>> {
  const rows = await prisma.testAttempt.findMany({
    where: { studentId: userId, testDate: { gte: addDays(startOfDay(), -7) } },
    select: { questionIds: true },
  });
  const used = new Set<string>();
  for (const row of rows) {
    if (Array.isArray(row.questionIds)) {
      for (const id of row.questionIds) if (typeof id === "string") used.add(id);
    }
  }
  return used;
}

async function pickQuestions(userId: string, domain: string): Promise<string[]> {
  const pool = await prisma.question.findMany({
    where: { domain, active: true },
    select: { id: true },
    take: 200,
  });
  if (pool.length === 0) {
    throw new ApiError(
      409,
      "NO_QUESTIONS",
      "Your college has not added questions for this domain yet.",
    );
  }

  const used = await recentQuestionIds(userId);
  const fresh = pool.filter((question) => !used.has(question.id));
  const source = fresh.length >= QUESTIONS_PER_TEST ? fresh : pool;
  return shuffle(source)
    .slice(0, Math.min(QUESTIONS_PER_TEST, source.length))
    .map((question) => question.id);
}

/** Today's test, created on first open so the questions stay fixed all day. */
export async function getDailyTest(userId: string, domain: string): Promise<DailyTest> {
  const today = startOfDay();

  let attempt = await prisma.testAttempt.findUnique({
    where: { studentId_testDate: { studentId: userId, testDate: today } },
  });

  if (!attempt) {
    const questionIds = await pickQuestions(userId, domain);
    attempt = await prisma.testAttempt.create({
      data: { studentId: userId, domain, testDate: today, questionIds, total: questionIds.length },
    });
  }

  const questionIds = Array.isArray(attempt.questionIds)
    ? (attempt.questionIds as string[])
    : [];
  const questions = await prisma.question.findMany({
    where: { id: { in: questionIds } },
    include: { topic: { select: { name: true } } },
  });
  const byId = new Map(questions.map((question) => [question.id, question]));
  const ordered = questionIds.flatMap((id) => {
    const question = byId.get(id);
    return question ? [question] : [];
  });

  const answers = await prisma.attemptAnswer.findMany({ where: { attemptId: attempt.id } });
  const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const submitted = attempt.submittedAt !== null;
  const questionPayload: DailyTestQuestion[] = ordered.map((question) => ({
    id: question.id,
    topic: question.topic?.name ?? null,
    prompt: question.body,
    // The correct option never leaves the server before submission.
    options: parseOptions(question.options),
  }));

  return {
    attemptId: attempt.id,
    date: isoDate(attempt.testDate),
    domain: attempt.domain,
    total: ordered.length,
    submitted,
    secondsLeft: null,
    questions: questionPayload,
    result: submitted
      ? {
          score: attempt.score ?? 0,
          total: attempt.total,
          percentage:
            attempt.total > 0 ? Math.round(((attempt.score ?? 0) / attempt.total) * 100) : 0,
          answers: ordered.map((question) => {
            const answer = answerByQuestion.get(question.id);
            return {
              questionId: question.id,
              chosen: answer?.chosen ?? null,
              isCorrect: answer?.isCorrect ?? false,
              correctOption: question.correctOption,
              explanation: question.explanation,
            };
          }),
        }
      : null,
  };
}

export type SubmitTestResult = {
  attemptId: string;
  score: number;
  total: number;
  percentage: number;
  streakDays: number;
  answers: { questionId: string; chosen: string | null; isCorrect: boolean; correctOption: string; explanation: string | null }[];
};

/**
 * Scores on the server only. Repeated submits are rejected, and the attempt
 * always belongs to the signed-in student.
 */
export async function submitDailyTest(
  userId: string,
  input: SubmitTestInput,
): Promise<SubmitTestResult> {
  const attempt = await prisma.testAttempt.findUnique({ where: { id: input.attemptId } });
  if (!attempt || attempt.studentId !== userId) {
    throw new ApiError(404, "ATTEMPT_NOT_FOUND", "That test could not be found.");
  }
  if (attempt.submittedAt) {
    throw new ApiError(409, "ALREADY_SUBMITTED", "You have already submitted today's test.");
  }

  const questionIds = Array.isArray(attempt.questionIds)
    ? (attempt.questionIds as string[])
    : [];
  const allowed = new Set(questionIds);
  for (const answer of input.answers) {
    if (!allowed.has(answer.questionId)) {
      throw new ApiError(422, "UNKNOWN_QUESTION", "That question is not part of today's test.");
    }
  }

  const questions = await prisma.question.findMany({ where: { id: { in: questionIds } } });
  const byId = new Map(questions.map((question) => [question.id, question]));
  const chosenByQuestion = new Map(input.answers.map((answer) => [answer.questionId, answer.chosen ?? null]));

  const graded = questionIds.map((id) => {
    const question = byId.get(id);
    const chosen = chosenByQuestion.get(id) ?? null;
    return {
      questionId: id,
      chosen,
      isCorrect: question ? chosen === question.correctOption : false,
      correctOption: question?.correctOption ?? "",
      explanation: question?.explanation ?? null,
    };
  });

  const score = graded.filter((answer) => answer.isCorrect).length;
  const total = questionIds.length;

  const streakDays = await prisma.$transaction(async (tx) => {
    // Conditional claim first: two simultaneous submits can only score once.
    const claimed = await tx.testAttempt.updateMany({
      where: { id: attempt.id, submittedAt: null },
      data: {
        score,
        total,
        durationSec: input.durationSec ?? null,
        submittedAt: new Date(),
      },
    });
    if (claimed.count !== 1) {
      throw new ApiError(409, "ALREADY_SUBMITTED", "You have already submitted today's test.");
    }

    await tx.attemptAnswer.deleteMany({ where: { attemptId: attempt.id } });
    if (graded.length > 0) {
      await tx.attemptAnswer.createMany({
        data: graded.map((answer) => ({
          attemptId: attempt.id,
          questionId: answer.questionId,
          chosen: answer.chosen,
          isCorrect: answer.isCorrect,
        })),
      });
    }

    // Streak: consecutive submitted-test days ending today.
    const dates = await tx.testAttempt.findMany({
      where: {
        studentId: userId,
        submittedAt: { not: null },
        testDate: { gte: addDays(startOfDay(), -365) },
      },
      select: { testDate: true },
      orderBy: { testDate: "desc" },
    });
    const seen = new Set(dates.map((row) => isoDate(row.testDate)));
    let cursor = startOfDay();
    let streak = 0;
    while (seen.has(isoDate(cursor))) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }

    const last30 = await tx.testAttempt.findMany({
      where: {
        studentId: userId,
        submittedAt: { not: null },
        testDate: { gte: addDays(startOfDay(), -30) },
      },
      select: { score: true, total: true },
    });
    const percentages = last30
      .filter((row) => row.total > 0 && row.score !== null)
      .map((row) => (row.score as number) / row.total * 100);
    const avg30 =
      percentages.length > 0
        ? Math.round((percentages.reduce((sum, value) => sum + value, 0) / percentages.length) * 100) / 100
        : null;

    await tx.student.update({
      where: { userId },
      data: { streakDays: streak, avgScore30d: avg30 },
    });

    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    await tx.notification.create({
      data: {
        userId,
        kind: "DAILY_TEST",
        title: `Daily test scored ${percentage}%`,
        body: `${score} of ${total} correct. ${streak} day${streak === 1 ? "" : "s"} in a row.`,
        link: "/progress",
      },
    });

    return streak;
  });

  await recordAudit({
    action: "student.daily_test.submitted",
    outcome: "SUCCESS",
    actorId: userId,
    target: attempt.id,
    detail: `${score}/${total}`,
  });

  return {
    attemptId: attempt.id,
    score,
    total,
    percentage: total > 0 ? Math.round((score / total) * 100) : 0,
    streakDays,
    answers: graded,
  };
}
