import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { listCareerRoles } from "@/lib/career/intelligence";
import { careerRolesQuerySchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireStudentSession();
    const query = readQuery(request, careerRolesQuerySchema);
    const view = await listCareerRoles(session.userId, session.collegeId, query.domain);
    return jsonOk({
      domainGroup: view.domainGroup,
      groups: view.groups,
      roles: view.roles,
      otherDomains: view.otherDomains,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
