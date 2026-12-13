import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { daysBetween, isoDate, shortDate, startOfDay } from "@/lib/student/dates";
import { buildMatchContext, scoreOpportunity, type JobMatch } from "@/lib/student/jobs";

export type JobSort = "relevance" | "recent" | "match" | "deadline";
export type DeadlineFilter = "open" | "soon" | "closed";

export type JobFilters = {
  q?: string;
  type?: "JOB" | "INTERNSHIP";
  employmentType?: string;
  experienceLevel?: string;
  workMode?: string;
  location?: string;
  company?: string;
  industry?: string;
  domain?: string;
  minMatch?: number;
  /** Minimum annual salary in rupees. Roles without a salary are excluded. */
  minSalary?: number;
  postedWithin?: number;
  deadline?: DeadlineFilter;
  saved?: boolean;
  verified?: boolean;
  includeClosed?: boolean;
  sort?: JobSort;
  page?: number;
};

export type SearchJobRow = {
  id: string;
  title: string;
  employer: string;
  companyId: string | null;
  companyVerified: boolean;
  type: string;
  employmentType: string | null;
  experienceLevel: string | null;
  meta: string;
  domain: string | null;
  location: string | null;
  workMode: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  payText: string | null;
  requiredSkills: string[];
  applyBy: string | null;
  applyByLabel: string | null;
  daysLeft: number | null;
  postedOn: string;
  postedLabel: string;
  recent: boolean;
  closingSoon: boolean;
  isOpen: boolean;
  external: boolean;
  externalUrl: string | null;
  saved: boolean;
  applied: boolean;
  applicationStatus: string | null;
  match: JobMatch;
};

export type JobSearchResult = {
  rows: SearchJobRow[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  companies: string[];
  domains: string[];
  locations: string[];
};

const PAGE_SIZE = 10;
const MAX_SCAN = 300;

const SELECT = {
  id: true,
  title: true,
  employerName: true,
  companyId: true,
  type: true,
  employmentType: true,
  experienceLevel: true,
  description: true,
  domain: true,
  requiredSkills: true,
  minScore: true,
  graduationYear: true,
  location: true,
  workMode: true,
  salaryMin: true,
  salaryMax: true,
  payText: true,
  applyBy: true,
  createdAt: true,
  infoUrl: true,
  isOpen: true,
  source: true,
  externalUrl: true,
  company: { select: { id: true, name: true, verified: true, industry: true } },
  savedBy: { select: { studentId: true } },
  applications: { select: { studentId: true, status: true } },
} as const;

type JobRecord = Prisma.OpportunityGetPayload<{ select: typeof SELECT }>;

export function toSearchRow(job: JobRecord, context: Awaited<ReturnType<typeof buildMatchContext>>, userId: string): SearchJobRow {
  const today = startOfDay();
  const daysLeft = job.applyBy ? daysBetween(today, job.applyBy) : null;
  const ageDays = Math.floor((Date.now() - job.createdAt.getTime()) / 86_400_000);
  const employer = job.company?.name ?? job.employerName;
  const typeLabel =
    job.employmentType === "INTERNSHIP" || job.type === "INTERNSHIP"
      ? "Internship"
      : job.employmentType === "PART_TIME"
        ? "Part-time"
        : job.employmentType === "CONTRACT"
          ? "Contract"
          : "Full-time";

  return {
    id: job.id,
    title: job.title,
    employer,
    companyId: job.company?.id ?? job.companyId,
    companyVerified: job.company?.verified ?? false,
    type: job.type,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    meta: [employer, job.location, typeLabel].filter(Boolean).join(" · "),
    domain: job.domain,
    location: job.location,
    workMode: job.workMode,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    payText: job.payText,
    requiredSkills: job.requiredSkills,
    applyBy: job.applyBy ? isoDate(job.applyBy) : null,
    applyByLabel: job.applyBy ? shortDate(job.applyBy) : null,
    daysLeft,
    postedOn: isoDate(job.createdAt),
    postedLabel: shortDate(job.createdAt),
    recent: ageDays <= 7,
    closingSoon: daysLeft !== null && daysLeft >= 0 && daysLeft <= 5,
    isOpen: job.isOpen && (daysLeft === null || daysLeft >= 0),
    external: Boolean(job.source),
    externalUrl:
      job.externalUrl && /^https:\/\/[^\s]+$/i.test(job.externalUrl) ? job.externalUrl : null,
    saved: job.savedBy.some((row) => row.studentId === userId),
    applied: job.applications.some((row) => row.studentId === userId),
    applicationStatus: job.applications.find((row) => row.studentId === userId)?.status ?? null,
    match: scoreOpportunity(job, context),
  };
}

function whereFor(userId: string, collegeId: string, filters: JobFilters): Prisma.OpportunityWhereInput {
  const today = startOfDay();
  const now = Date.now();
  const and: Prisma.OpportunityWhereInput[] = [{ collegeId }];

  if (!filters.includeClosed) and.push({ isOpen: true });
  if (filters.deadline === "open") {
    and.push({ OR: [{ applyBy: null }, { applyBy: { gte: today } }] });
  }
  if (filters.deadline === "soon") {
    and.push({ applyBy: { gte: today, lte: new Date(today.getTime() + 7 * 86_400_000) } });
  }
  if (filters.deadline === "closed") {
    and.push({ OR: [{ isOpen: false }, { applyBy: { lt: today } }] });
  }

  if (filters.q) {
    const q = filters.q;
    and.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { employerName: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { domain: { contains: q, mode: "insensitive" } },
        { company: { name: { contains: q, mode: "insensitive" } } },
        { requiredSkills: { has: q } },
      ],
    });
  }
  if (filters.type) and.push({ type: filters.type });
  if (filters.employmentType) {
    and.push({
      OR: [
        { employmentType: filters.employmentType },
        ...(filters.employmentType === "INTERNSHIP" ? [{ type: "INTERNSHIP" }] : []),
      ],
    });
  }
  if (filters.experienceLevel) and.push({ experienceLevel: filters.experienceLevel });
  if (filters.workMode) and.push({ workMode: filters.workMode });
  if (filters.location) and.push({ location: { contains: filters.location, mode: "insensitive" } });
  if (filters.domain) and.push({ domain: { contains: filters.domain, mode: "insensitive" } });
  if (filters.company) {
    and.push({
      OR: [
        { employerName: { contains: filters.company, mode: "insensitive" } },
        { company: { name: { contains: filters.company, mode: "insensitive" } } },
      ],
    });
  }
  if (filters.industry) {
    and.push({ company: { industry: { contains: filters.industry, mode: "insensitive" } } });
  }
  if (filters.verified) and.push({ company: { verified: true } });
  if (filters.minSalary) {
    and.push({
      OR: [
        { salaryMin: { gte: filters.minSalary } },
        { salaryMax: { gte: filters.minSalary } },
      ],
    });
  }
  if (filters.saved) and.push({ savedBy: { some: { studentId: userId } } });
  if (filters.postedWithin) {
    and.push({ createdAt: { gte: new Date(now - filters.postedWithin * 86_400_000) } });
  }

  return { AND: and };
}

/** Every scored row for the filters, with no page slice. Callers that need
 * pagination use `searchJobs`; the career services use this directly. */
export async function scanJobs(
  userId: string,
  collegeId: string,
  filters: JobFilters = {},
): Promise<SearchJobRow[]> {
  const [context, jobs] = await Promise.all([
    buildMatchContext(userId, collegeId),
    prisma.opportunity.findMany({
      where: whereFor(userId, collegeId, filters),
      orderBy: { createdAt: "desc" },
      take: MAX_SCAN,
      select: SELECT,
    }),
  ]);

  const rows = jobs.map((job) => toSearchRow(job, context, userId));
  return rows.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
    if (b.match.score !== a.match.score) return b.match.score - a.match.score;
    return b.postedOn.localeCompare(a.postedOn);
  });
}

export async function searchJobs(
  userId: string,
  collegeId: string,
  filters: JobFilters,
): Promise<JobSearchResult> {
  const page = Math.max(1, filters.page ?? 1);
  const [context, jobs, facets] = await Promise.all([
    buildMatchContext(userId, collegeId),
    prisma.opportunity.findMany({
      where: whereFor(userId, collegeId, filters),
      orderBy: [
        ...(filters.sort === "recent" ? [{ createdAt: "desc" as const }] : []),
        ...(filters.sort === "deadline" ? [{ applyBy: "asc" as const }] : []),
        { createdAt: "desc" as const },
      ],
      take: MAX_SCAN,
      select: SELECT,
    }),
    prisma.opportunity.findMany({
      where: { collegeId, isOpen: true },
      select: { employerName: true, domain: true, location: true },
      take: 500,
    }),
  ]);

  let rows = jobs.map((job) => toSearchRow(job, context, userId));

  if (filters.minMatch !== undefined) {
    rows = rows.filter((row) => row.match.score >= filters.minMatch!);
  }

  const sort = filters.sort ?? "relevance";
  rows.sort((a, b) => {
    if (sort === "recent") return b.postedOn.localeCompare(a.postedOn);
    if (sort === "deadline") {
      if (a.daysLeft === null) return 1;
      if (b.daysLeft === null) return -1;
      return a.daysLeft - b.daysLeft;
    }
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (sort === "match") return b.match.score - a.match.score;
    if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
    if (b.match.score !== a.match.score) return b.match.score - a.match.score;
    return b.postedOn.localeCompare(a.postedOn);
  });

  const total = rows.length;
  const start = (page - 1) * PAGE_SIZE;

  const unique = (values: (string | null)[]) =>
    [...new Set(values.filter((value): value is string => Boolean(value)))].sort((a, b) =>
      a.localeCompare(b),
    );

  return {
    rows: rows.slice(start, start + PAGE_SIZE),
    total,
    page,
    pageSize: PAGE_SIZE,
    hasMore: start + PAGE_SIZE < total,
    companies: unique(facets.map((row) => row.employerName)),
    domains: unique(facets.map((row) => row.domain)),
    locations: unique(facets.map((row) => row.location)),
  };
}

export type CompanyProfile = {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  description: string | null;
  size: string | null;
  location: string | null;
  verified: boolean;
  openRoles: SearchJobRow[];
  closedRoles: number;
};

export async function getCompanyProfile(
  userId: string,
  collegeId: string,
  companyId: string,
): Promise<CompanyProfile> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      name: true,
      website: true,
      industry: true,
      description: true,
      size: true,
      location: true,
      verified: true,
      createdAt: true,
    },
  });
  if (!company) {
    throw new ApiError(404, "COMPANY_NOT_FOUND", "That employer could not be found.");
  }

  const [context, jobs, closedRoles] = await Promise.all([
    buildMatchContext(userId, collegeId),
    prisma.opportunity.findMany({
      where: { companyId: company.id, collegeId, isOpen: true },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: SELECT,
    }),
    prisma.opportunity.count({ where: { companyId: company.id, collegeId, isOpen: false } }),
  ]);

  return {
    id: company.id,
    name: company.name,
    website: company.website && /^https:\/\/[^\s]+$/i.test(company.website) ? company.website : null,
    industry: company.industry,
    description: company.description,
    size: company.size,
    location: company.location,
    verified: company.verified,
    openRoles: jobs.map((job) => toSearchRow(job, context, userId)),
    closedRoles,
  };
}

export async function reportJob(
  userId: string,
  collegeId: string,
  jobId: string,
  input: { reason: string; detail?: string },
): Promise<{ reported: true }> {
  const job = await prisma.opportunity.findFirst({
    where: { id: jobId, collegeId },
    select: { id: true },
  });
  if (!job) {
    throw new ApiError(404, "JOB_NOT_FOUND", "That role could not be found.");
  }

  try {
    await prisma.jobReport.create({
      data: {
        opportunityId: jobId,
        studentId: userId,
        reason: input.reason,
        detail: input.detail ?? null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "ALREADY_REPORTED", "You already reported this role.");
    }
    throw error;
  }

  await recordAudit({
    action: "student.job.reported",
    outcome: "SUCCESS",
    actorId: userId,
    target: jobId,
    detail: input.reason,
  });

  return { reported: true };
}
