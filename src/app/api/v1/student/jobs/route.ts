import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { listJobs } from "@/lib/student/jobs";
import { jobQuerySchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireStudentSession("search");
    const filters = readQuery(request, jobQuerySchema);
    return jsonOk(await listJobs(session.userId, session.collegeId, filters));
  } catch (error) {
    return handleApiError(error);
  }
}
