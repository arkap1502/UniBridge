import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { daysBetween, shortDate, startOfDay } from "@/lib/student/dates";
import { notifyUser } from "@/lib/notify";
import type {
  OpportunityInput,
  OpportunityUpdateInput,
  PlacementQuery,
} from "@/lib/validation/college";

export type DriveRow = {
  id: string;
  title: string;
  company: string;
  type: string;
  domain: string | null;
  location: string | null;
  workMode: string | null;
  isOpen: boolean;
  applyBy: string | null;
  applyByLabel: string | null;
  daysLeft: number | null;
  applications: number;
  shortlisted: number;
  interview: number;
  offered: number;
};

export type PlacementBoard = {
  stats: {
    openDrives: number;
    applicationsThisWeek: number;
    shortlisted: number;
    offers: number;
    placed: number;
  };
  counts: { open: number; closed: number; total: number };
  drives: DriveRow[];
  funnel: { label: string; status: string; count: number }[];
};

const FUNNEL_STATUSES = ["APPLIED", "SHORTLISTED", "INTERVIEW", "OFFERED", "JOINED"] as const;

function driveWhereFor(collegeId: string, filters: PlacementQuery): Prisma.OpportunityWhereInput {
  const today = startOfDay();
  const where: Prisma.OpportunityWhereInput = { collegeId };
  const and: Prisma.OpportunityWhereInput[] = [];

  if (filters.q) {
    and.push({
      OR: [
        { title: { contains: filters.q, mode: "insensitive" } },
        { employerName: { contains: filters.q, mode: "insensitive" } },
        { domain: { contains: filters.q, mode: "insensitive" } },
      ],
    });
  }
  if (filters.status === "OPEN") {
    and.push({
      isOpen: true,
      OR: [{ applyBy: null }, { applyBy: { gte: today } }],
    });
  }
  if (filters.status === "CLOSED") {
    and.push({
      OR: [{ isOpen: false }, { applyBy: { lt: today } }],
    });
  }
  if (and.length > 0) where.AND = and;

  return where;
}

export async function getPlacementBoard(
  collegeId: string,
  filters: PlacementQuery = {},
): Promise<PlacementBoard> {
  const today = startOfDay();
  const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [drives, applicationsThisWeek, funnel, openCount, closedCount] = await Promise.all([
    prisma.opportunity.findMany({
      where: driveWhereFor(collegeId, filters),
      orderBy: [{ isOpen: "desc" }, { applyBy: "asc" }, { createdAt: "desc" }],
      take: 50,
      include: { applications: { select: { status: true } } },
    }),
    prisma.application.count({
      where: { opportunity: { collegeId }, createdAt: { gte: weekAgo } },
    }),
    prisma.application.groupBy({
      by: ["status"],
      where: { opportunity: { collegeId } },
      _count: { _all: true },
    }),
    prisma.opportunity.count({
      where: {
        collegeId,
        isOpen: true,
        OR: [{ applyBy: null }, { applyBy: { gte: today } }],
      },
    }),
    prisma.opportunity.count({
      where: {
        collegeId,
        OR: [{ isOpen: false }, { applyBy: { lt: today } }],
      },
    }),
  ]);

  const rows: DriveRow[] = drives.map((drive) => {
    const count = (status: string) => drive.applications.filter((row) => row.status === status).length;
    return {
      id: drive.id,
      title: drive.title,
      company: drive.employerName,
      type: drive.type,
      domain: drive.domain,
      location: drive.location,
      workMode: drive.workMode,
      isOpen: drive.isOpen,
      applyBy: drive.applyBy ? drive.applyBy.toISOString().slice(0, 10) : null,
      applyByLabel: drive.applyBy ? shortDate(drive.applyBy) : null,
      daysLeft: drive.applyBy ? daysBetween(today, drive.applyBy) : null,
      applications: drive.applications.length,
      shortlisted: count("SHORTLISTED"),
      interview: count("INTERVIEW"),
      offered: count("OFFERED") + count("JOINED"),
    };
  });

  const funnelCounts = new Map(funnel.map((row) => [row.status, row._count._all]));
  const labels: Record<(typeof FUNNEL_STATUSES)[number], string> = {
    APPLIED: "Applied",
    SHORTLISTED: "Shortlisted",
    INTERVIEW: "Interview",
    OFFERED: "Offered",
    JOINED: "Joined",
  };

  return {
    stats: {
      openDrives: openCount,
      applicationsThisWeek,
      shortlisted: funnelCounts.get("SHORTLISTED") ?? 0,
      offers: (funnelCounts.get("OFFERED") ?? 0) + (funnelCounts.get("JOINED") ?? 0),
      placed: funnelCounts.get("JOINED") ?? 0,
    },
    counts: { open: openCount, closed: closedCount, total: openCount + closedCount },
    drives: rows,
    funnel: FUNNEL_STATUSES.map((status) => ({
      label: labels[status],
      status,
      count: funnelCounts.get(status) ?? 0,
    })),
  };
}

function parseDay(value: string | undefined): Date | null {
  if (!value) return null;
  const day = new Date(`${value}T00:00:00`);
  return Number.isNaN(day.getTime()) ? null : day;
}

export async function createDrive(
  collegeId: string,
  staffUserId: string,
  input: OpportunityInput,
): Promise<{ id: string }> {
  const company = await prisma.company.upsert({
    where: { name: input.employerName },
    update: {},
    create: { name: input.employerName },
    select: { id: true },
  });

  const drive = await prisma.opportunity.create({
    data: {
      collegeId,
      companyId: company.id,
      title: input.title,
      employerName: input.employerName,
      type: input.type,
      description: input.description,
      domain: input.domain ?? null,
      requiredSkills: input.requiredSkills,
      minScore: input.minScore ?? null,
      graduationYear: input.graduationYear ?? null,
      location: input.location ?? null,
      workMode: input.workMode ?? null,
      employmentType: input.employmentType ?? null,
      experienceLevel: input.experienceLevel ?? null,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      payText: input.payText ?? null,
      applyBy: parseDay(input.applyBy),
      infoUrl: input.infoUrl ?? null,
      isOpen: input.isOpen ?? true,
      postedBy: staffUserId,
    },
    select: { id: true },
  });

  await recordAudit({
    action: "college.placement.created",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: drive.id,
    detail: input.employerName,
  });

  return drive;
}

export async function updateDrive(
  collegeId: string,
  staffUserId: string,
  driveId: string,
  input: OpportunityUpdateInput,
): Promise<{ id: string; updated: true }> {
  const drive = await prisma.opportunity.findFirst({
    where: { id: driveId, collegeId },
    select: { id: true },
  });
  if (!drive) {
    throw new ApiError(404, "DRIVE_NOT_FOUND", "That drive is not in your college.");
  }

  const company = input.employerName
    ? await prisma.company.upsert({
        where: { name: input.employerName },
        update: {},
        create: { name: input.employerName },
        select: { id: true },
      })
    : null;

  await prisma.opportunity.update({
    where: { id: drive.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.employerName !== undefined ? { employerName: input.employerName } : {}),
      ...(company ? { companyId: company.id } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.domain !== undefined ? { domain: input.domain } : {}),
      ...(input.requiredSkills !== undefined ? { requiredSkills: input.requiredSkills } : {}),
      ...(input.minScore !== undefined ? { minScore: input.minScore } : {}),
      ...(input.graduationYear !== undefined
        ? { graduationYear: input.graduationYear }
        : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.workMode !== undefined ? { workMode: input.workMode } : {}),
      ...(input.employmentType !== undefined ? { employmentType: input.employmentType } : {}),
      ...(input.experienceLevel !== undefined ? { experienceLevel: input.experienceLevel } : {}),
      ...(input.salaryMin !== undefined ? { salaryMin: input.salaryMin } : {}),
      ...(input.salaryMax !== undefined ? { salaryMax: input.salaryMax } : {}),
      ...(input.payText !== undefined ? { payText: input.payText } : {}),
      ...(input.applyBy !== undefined ? { applyBy: parseDay(input.applyBy) } : {}),
      ...(input.infoUrl !== undefined ? { infoUrl: input.infoUrl } : {}),
      ...(input.isOpen !== undefined ? { isOpen: input.isOpen } : {}),
    },
  });

  await recordAudit({
    action: "college.placement.updated",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: drive.id,
    detail: Object.keys(input).join(","),
  });

  return { id: drive.id, updated: true };
}

/* --------------------------------------------------------- employers */

export type EmployerRow = {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  location: string | null;
  verified: boolean;
  openRoles: number;
  totalRoles: number;
};

/** Companies that have posted at least one role for this college. */
export async function listEmployers(collegeId: string): Promise<EmployerRow[]> {
  const companies = await prisma.company.findMany({
    where: { opportunities: { some: { collegeId } } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      industry: true,
      website: true,
      location: true,
      verified: true,
      opportunities: { where: { collegeId }, select: { isOpen: true } },
    },
  });

  return companies.map((company) => ({
    id: company.id,
    name: company.name,
    industry: company.industry,
    website: company.website,
    location: company.location,
    verified: company.verified,
    openRoles: company.opportunities.filter((row) => row.isOpen).length,
    totalRoles: company.opportunities.length,
  }));
}

/** Staff mark an employer verified only after checking the company directly. */
export async function setEmployerVerified(
  collegeId: string,
  staffUserId: string,
  companyId: string,
  verified: boolean,
): Promise<{ id: string; verified: boolean }> {
  const company = await prisma.company.findFirst({
    where: { id: companyId, opportunities: { some: { collegeId } } },
    select: { id: true, name: true },
  });
  if (!company) {
    throw new ApiError(404, "COMPANY_NOT_FOUND", "That employer has no roles in your college.");
  }

  const updated = await prisma.company.update({
    where: { id: company.id },
    data: { verified },
    select: { id: true, verified: true },
  });

  await recordAudit({
    action: "college.company.verification_changed",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: company.id,
    detail: `${company.name}: ${verified ? "verified" : "unverified"}`,
  });

  return updated;
}

export type ApplicantRow = {
  applicationId: string;
  studentId: string;
  name: string;
  rollNumber: string;
  department: string | null;
  course: string | null;
  status: string;
  matchScore: number | null;
  appliedOn: string;
  appliedLabel: string;
  coverNote: string | null;
};

export async function listApplicants(
  collegeId: string,
  driveId: string,
): Promise<{ drive: { id: string; title: string; company: string; isOpen: boolean }; rows: ApplicantRow[] }> {
  const drive = await prisma.opportunity.findFirst({
    where: { id: driveId, collegeId },
    select: { id: true, title: true, employerName: true, isOpen: true },
  });
  if (!drive) {
    throw new ApiError(404, "DRIVE_NOT_FOUND", "That drive is not in your college.");
  }

  const applications = await prisma.application.findMany({
    where: { opportunityId: drive.id },
    orderBy: [{ matchScoreAtApply: "desc" }, { createdAt: "asc" }],
    include: {
      student: {
        select: {
          userId: true,
          fullName: true,
          rollNumber: true,
          department: true,
          course: true,
        },
      },
    },
  });

  return {
    drive: {
      id: drive.id,
      title: drive.title,
      company: drive.employerName,
      isOpen: drive.isOpen,
    },
    rows: applications.map((application) => ({
      applicationId: application.id,
      studentId: application.student.userId,
      name: application.student.fullName,
      rollNumber: application.student.rollNumber,
      department: application.student.department,
      course: application.student.course,
      status: application.status,
      matchScore: application.matchScoreAtApply,
      appliedOn: application.createdAt.toISOString().slice(0, 10),
      appliedLabel: shortDate(application.createdAt),
      coverNote: application.coverNote,
    })),
  };
}

export async function setApplicationStatus(
  collegeId: string,
  staffUserId: string,
  applicationId: string,
  input: { status: string; note?: string },
): Promise<{ id: string; status: string }> {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, opportunity: { collegeId } },
    select: {
      id: true,
      studentId: true,
      status: true,
      opportunity: { select: { title: true, employerName: true } },
    },
  });
  if (!application) {
    throw new ApiError(404, "APPLICATION_NOT_FOUND", "That application is not in your college.");
  }
  if (application.status === "WITHDRAWN" && input.status !== "APPLIED") {
    throw new ApiError(
      409,
      "APPLICATION_WITHDRAWN",
      "The student withdrew this application, so its status cannot be moved.",
    );
  }

  const updated = await prisma.application.update({
    where: { id: application.id },
    data: { status: input.status, statusUpdatedBy: staffUserId },
    select: { id: true, status: true },
  });

  await Promise.all([
    notifyUser({
      userId: application.studentId,
      kind: "APPLICATION",
      title: `${application.opportunity.employerName}: ${input.status.toLowerCase()}`,
      body:
        input.note ??
        `Your application for ${application.opportunity.title} is now ${input.status.toLowerCase()}.`,
      link: "/applications",
    }),
    recordAudit({
      action: "college.application.status_changed",
      outcome: "SUCCESS",
      actorId: staffUserId,
      target: application.id,
      detail: `${application.status} -> ${input.status}`,
    }),
  ]);

  return updated;
}

