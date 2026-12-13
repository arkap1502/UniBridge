import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getCareerInsights } from "@/lib/career/intelligence";
import { careerRolesQuerySchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireStudentSession();
    const query = readQuery(request, careerRolesQuerySchema);
    return jsonOk(await getCareerInsights(session.userId, session.collegeId, query.domain));
  } catch (error) {
    return handleApiError(error);
  }
}
