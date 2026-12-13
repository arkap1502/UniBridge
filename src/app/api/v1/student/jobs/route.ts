import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { searchJobs } from "@/lib/student/job-search";
import { jobQuerySchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireStudentSession("search");
    const query = readQuery(request, jobQuerySchema);
    const result = await searchJobs(session.userId, session.collegeId, {
      q: query.q,
      type: query.type,
      employmentType: query.employmentType,
      experienceLevel: query.experienceLevel,
      workMode: query.remote === "true" ? "REMOTE" : query.workMode,
      location: query.location,
      company: query.company,
      industry: query.industry,
      domain: query.domain,
      minMatch: query.minMatch,
      minSalary: query.minSalary,
      postedWithin: query.postedWithin,
      deadline: query.deadline,
      saved: query.saved === "true",
      verified: query.verified === "true",
      sort: query.sort,
      page: query.page,
    });

    return jsonOk({
      jobs: result.rows,
      pagination: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        hasMore: result.hasMore,
      },
      facets: {
        companies: result.companies,
        domains: result.domains,
        locations: result.locations,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
