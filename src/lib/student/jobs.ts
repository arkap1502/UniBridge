import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { addDays, daysBetween, isoDate, shortDate, startOfDay } from "@/lib/student/dates";
import { getResume } from "@/lib/student/resume";
import { getStudentProfile } from "@/lib/student/profile";
import { buildResumePdf } from "@/lib/pdf/resume";
import { notifyUser } from "@/lib/notify";

/* -------------------------------------------------------------- matching */

export type { JobMatch, MatchContext } from "@/lib/student/match";
export { MATCH_WEIGHTS, scoreOpportunity } from "@/lib/student/match";

import {
  MATCH_WEIGHTS,
  scoreOpportunity,
  type JobMatch,
  type MatchContext,
} from "@/lib/student/match";

export async function buildMatchContext(userId: string, collegeId: string): Promise<MatchContext> {
  const [student, resume, attempts, videos, completedVideos] = await Promise.all([
    prisma.student.findUnique({
      where: { userId },
      select: {
        domain: true,
        graduationYear: true,
        preferredLocation: true,
        preferredWorkMode: true,
        streakDays: true,
        avgScore30d: true,
      },
    }),
    prisma.resume.findFirst({
      where: { studentId: userId, deletedAt: null },
      select: { skills: { select: { skill: true } } },
    }),
    prisma.testAttempt.findMany({
      where: { studentId: userId, submittedAt: { not: null }, testDate: { gte: addDays(startOfDay(), -30) } },
      select: { score: true, total: true },
    }),
    prisma.video.count({ where: { course: { collegeId } } }),
    prisma.videoProgress.count({
      where: { studentId: userId, completed: true, video: { course: { collegeId } } },
    }),
  ]);

  const percentages = attempts
    .filter((attempt) => attempt.total > 0 && attempt.score !== null)
    .map((attempt) => ((attempt.score as number) / attempt.total) * 100);
  const averageFromAttempts =
    percentages.length > 0
      ? Math.round((percentages.reduce((sum, value) => sum + value, 0) / percentages.length) * 10) / 10
      : null;

  return {
    domain: student?.domain ?? null,
    graduationYear: student?.graduationYear ?? null,
    preferredLocation: student?.preferredLocation ?? null,
    preferredWorkMode: student?.preferredWorkMode ?? null,
    skills: resume?.skills.map((row) => row.skill) ?? [],
    averageScore: averageFromAttempts ?? student?.avgScore30d ?? null,
    streakDays: student?.streakDays ?? 0,
    courseCompletion: videos > 0 ? Math.round((completedVideos / videos) * 100) : 0,
  };
}

/* ------------------------------------------------------------------- jobs */

export type JobRow = {
  id: string;
  title: string;
  employer: string;
  companyId: string | null;
  companyVerified: boolean;
  type: string;
  employmentType: string | null;
  experienceLevel: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  meta: string;
  domain: string | null;
  location: string | null;
  workMode: string | null;
  payText: string | null;
  requiredSkills: string[];
  postedOn: string;
  postedLabel: string;
  applyBy: string | null;
  daysLeft: number | null;
  saved: boolean;
  applied: boolean;
  /** True for a licensed feed role: the student applies on the employer site. */
  external: boolean;
  externalUrl: string | null;
  match: JobMatch;
};

export type JobDetail = JobRow & {
  description: string;
  minScore: number | null;
  graduationYear: number | null;
  infoUrl: string | null;
  isOpen: boolean;
  applyByLabel: string | null;
  applicationStatus: string | null;
};

const JOB_SELECT = {
  id: true,
  title: true,
  employerName: true,
  type: true,
  description: true,
  domain: true,
  requiredSkills: true,
  minScore: true,
  graduationYear: true,
  location: true,
  workMode: true,
  payText: true,
  applyBy: true,
  createdAt: true,
  infoUrl: true,
  isOpen: true,
  companyId: true,
  employmentType: true,
  experienceLevel: true,
  salaryMin: true,
  salaryMax: true,
  source: true,
  externalUrl: true,
  company: { select: { name: true, verified: true } },
  savedBy: { select: { studentId: true } },
  applications: { select: { studentId: true, status: true } },
} as const;

type JobRecord = Prisma.OpportunityGetPayload<{ select: typeof JOB_SELECT }>;

function toRow(job: JobRecord, context: MatchContext, userId: string): JobDetail {
  const today = startOfDay();
  const daysLeft = job.applyBy ? daysBetween(today, job.applyBy) : null;
  const metaParts = [
    job.company?.name ?? job.employerName,
    job.location,
    job.type === "INTERNSHIP" ? "Internship" : "Full-time",
  ];

  return {
    id: job.id,
    title: job.title,
    employer: job.company?.name ?? job.employerName,
    companyId: job.companyId,
    companyVerified: job.company?.verified ?? false,
    external: Boolean(job.source),
    externalUrl:
      job.externalUrl && /^https:\/\/[^\s]+$/i.test(job.externalUrl) ? job.externalUrl : null,
    type: job.type,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    meta: metaParts.filter(Boolean).join(" · "),
    domain: job.domain,
    location: job.location,
    workMode: job.workMode,
    payText: job.payText,
    requiredSkills: job.requiredSkills,
    postedOn: isoDate(job.createdAt),
    postedLabel: shortDate(job.createdAt),
    applyBy: job.applyBy ? isoDate(job.applyBy) : null,
    applyByLabel: job.applyBy ? shortDate(job.applyBy) : null,
    daysLeft,
    saved: job.savedBy.some((row) => row.studentId === userId),
    applied: job.applications.some((row) => row.studentId === userId),
    applicationStatus:
      job.applications.find((row) => row.studentId === userId)?.status ?? null,
    description: job.description,
    minScore: job.minScore,
    graduationYear: job.graduationYear,
    // Staff-entered links are only surfaced when they are plain https URLs.
    infoUrl: job.infoUrl && /^https:\/\/[^\s]+$/i.test(job.infoUrl) ? job.infoUrl : null,
    isOpen: job.isOpen,
    match: scoreOpportunity(job, context),
  };
}

/** Open roles for the student's college, best match first. Ineligible roles sink. */
export async function listJobs(
  userId: string,
  collegeId: string,
  filters: { q?: string; type?: "JOB" | "INTERNSHIP"; remote?: "true" | "false"; saved?: "true" },
): Promise<JobRow[]> {
  const context = await buildMatchContext(userId, collegeId);

  const jobs = await prisma.opportunity.findMany({
    where: {
      collegeId,
      isOpen: true,
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.remote === "true" ? { workMode: "REMOTE" } : {}),
      ...(filters.saved === "true" ? { savedBy: { some: { studentId: userId } } } : {}),
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: "insensitive" } },
              { employerName: { contains: filters.q, mode: "insensitive" } },
              { description: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: JOB_SELECT,
    take: 60,
  });

  const rows = jobs.map((job) => toRow(job, context, userId));
  return rows.sort((a, b) => {
    if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
    return b.match.score - a.match.score;
  });
}

export async function getJob(
  userId: string,
  collegeId: string,
  jobId: string,
): Promise<JobDetail> {
  const [context, job] = await Promise.all([
    buildMatchContext(userId, collegeId),
    prisma.opportunity.findFirst({ where: { id: jobId, collegeId }, select: JOB_SELECT }),
  ]);
  if (!job) {
    throw new ApiError(404, "JOB_NOT_FOUND", "That role could not be found.");
  }
  return toRow(job, context, userId);
}

export async function toggleSavedJob(
  userId: string,
  collegeId: string,
  jobId: string,
): Promise<{ saved: boolean }> {
  const job = await prisma.opportunity.findFirst({
    where: { id: jobId, collegeId },
    select: { id: true },
  });
  if (!job) {
    throw new ApiError(404, "JOB_NOT_FOUND", "That role could not be found.");
  }

  const existing = await prisma.savedJob.findUnique({
    where: { studentId_opportunityId: { studentId: userId, opportunityId: jobId } },
  });
  if (existing) {
    await prisma.savedJob.delete({
      where: { studentId_opportunityId: { studentId: userId, opportunityId: jobId } },
    });
    return { saved: false };
  }

  await prisma.savedJob.create({ data: { studentId: userId, opportunityId: jobId } });
  return { saved: true };
}

export async function applyToJob(
  userId: string,
  collegeId: string,
  jobId: string,
  coverNote: string | undefined,
): Promise<{ applicationId: string; status: string; matchScore: number }> {
  const rate = await consumeRateLimit(
    `apply:student:${userId}`,
    LIMITS.applyPerStudent.limit,
    LIMITS.applyPerStudent.windowMs,
  );
  if (!rate.allowed) throw tooManyRequests(rate.retryAfterSeconds);

  const [context, job, resume, resumePayload, profile] = await Promise.all([
    buildMatchContext(userId, collegeId),
    prisma.opportunity.findFirst({
      where: { id: jobId, collegeId },
      select: { ...JOB_SELECT, collegeId: true },
    }),
    prisma.resume.findFirst({
      where: { studentId: userId, deletedAt: null },
      select: { id: true },
    }),
    getResume(userId),
    getStudentProfile(userId),
  ]);

  if (!job) {
    throw new ApiError(404, "JOB_NOT_FOUND", "That role could not be found.");
  }
  if (!job.isOpen) {
    throw new ApiError(409, "JOB_CLOSED", "This role is no longer accepting applications.");
  }
  if (job.applyBy && daysBetween(startOfDay(), job.applyBy) < 0) {
    throw new ApiError(409, "DEADLINE_PASSED", "The application deadline has passed.");
  }
  const match = scoreOpportunity(job, context);
  if (!match.eligible) {
    throw new ApiError(
      409,
      "NOT_ELIGIBLE",
      "Your profile does not meet the eligibility rules for this role yet.",
    );
  }
  if (!resume) {
    throw new ApiError(409, "RESUME_REQUIRED", "Add your resume before applying.");
  }

  // Freeze the resume at apply time: the employer PDF never changes afterwards.
  const pdf = await buildResumePdf({
    fullName: profile.fullName,
    email: profile.email,
    phone: profile.phone,
    college: profile.college.name,
    headline: resumePayload.headline,
    summary: resumePayload.summary,
    education: resumePayload.education,
    experience: resumePayload.experience,
    projects: resumePayload.projects,
    skills: resumePayload.skills,
    certificates: resumePayload.certificates,
  });

  try {
    const application = await prisma.application.create({
      data: {
        opportunityId: job.id,
        studentId: userId,
        coverNote: coverNote ?? null,
        resumePdfKey: `applications/${userId}/${resume.id}.pdf`,
        resumeSnapshot: {
          profile: {
            fullName: profile.fullName,
            email: profile.email,
            phone: profile.phone,
            college: profile.college.name,
            rollNumber: profile.rollNumber,
          },
          resume: {
            headline: resumePayload.headline,
            summary: resumePayload.summary,
            education: resumePayload.education,
            experience: resumePayload.experience,
            projects: resumePayload.projects,
            skills: resumePayload.skills,
            certificates: resumePayload.certificates,
          },
        },
        resumePdf: Buffer.from(pdf),
        matchScoreAtApply: match.score,
      },
      select: { id: true, status: true },
    });

    await Promise.all([
      notifyUser({
        userId,
        kind: "APPLICATION",
        title: `Applied to ${job.title}`,
        body: `${job.employerName} has your application. You can track it under Applications.`,
        link: "/applications",
      }),
      recordAudit({
        action: "student.application.created",
        outcome: "SUCCESS",
        actorId: userId,
        target: job.id,
        detail: `match ${match.score}`,
      }),
    ]);

    return { applicationId: application.id, status: application.status, matchScore: match.score };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "ALREADY_APPLIED", "You have already applied to this role.");
    }
    throw error;
  }
}

/* ---------------------------------------------------------- applications */

export type ApplicationRow = {
  id: string;
  status: string;
  appliedOn: string;
  appliedLabel: string;
  updatedLabel: string;
  hasPdf: boolean;
  matchScore: number | null;
  coverNote: string | null;
  canWithdraw: boolean;
  job: {
    id: string;
    title: string;
    employer: string;
    type: string;
    location: string | null;
    workMode: string | null;
  };
};

export type ApplicationsSummary = {
  stats: { total: number; applied: number; shortlisted: number; interview: number; offered: number };
  rows: ApplicationRow[];
};

export const WITHDRAWABLE = ["APPLIED", "SHORTLISTED", "INTERVIEW"] as const;

export async function listApplications(userId: string): Promise<ApplicationsSummary> {
  const rows = await prisma.application.findMany({
    where: { studentId: userId },
    orderBy: { createdAt: "desc" },
    include: {
      opportunity: {
        select: {
          id: true,
          title: true,
          employerName: true,
          type: true,
          location: true,
          workMode: true,
        },
      },
    },
  });

  const mapped: ApplicationRow[] = rows.map((row) => ({
    id: row.id,
    status: row.status,
    appliedOn: isoDate(row.createdAt),
    appliedLabel: shortDate(row.createdAt),
    updatedLabel: shortDate(row.updatedAt),
    hasPdf: row.resumePdf !== null,
    matchScore: row.matchScoreAtApply,
    coverNote: row.coverNote,
    canWithdraw: (WITHDRAWABLE as readonly string[]).includes(row.status),
    job: {
      id: row.opportunity.id,
      title: row.opportunity.title,
      employer: row.opportunity.employerName,
      type: row.opportunity.type,
      location: row.opportunity.location,
      workMode: row.opportunity.workMode,
    },
  }));

  const count = (status: string) => rows.filter((row) => row.status === status).length;
  return {
    stats: {
      total: rows.filter((row) => row.status !== "WITHDRAWN").length,
      applied: count("APPLIED"),
      shortlisted: count("SHORTLISTED"),
      interview: count("INTERVIEW"),
      offered: count("OFFERED") + count("JOINED"),
    },
    rows: mapped,
  };
}

export async function withdrawApplication(
  userId: string,
  applicationId: string,
): Promise<{ status: string }> {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    select: { id: true, studentId: true, status: true },
  });
  if (!application || application.studentId !== userId) {
    throw new ApiError(404, "APPLICATION_NOT_FOUND", "That application could not be found.");
  }
  if (!(WITHDRAWABLE as readonly string[]).includes(application.status)) {
    throw new ApiError(
      409,
      "CANNOT_WITHDRAW",
      "This application can no longer be withdrawn. Contact your placement cell.",
    );
  }

  await prisma.application.update({
    where: { id: application.id },
    data: { status: "WITHDRAWN", statusUpdatedBy: userId },
  });
  await recordAudit({
    action: "student.application.withdrawn",
    outcome: "SUCCESS",
    actorId: userId,
    target: application.id,
  });

  return { status: "WITHDRAWN" };
}

export const APPLICATION_MATCH_WEIGHTS = MATCH_WEIGHTS;

