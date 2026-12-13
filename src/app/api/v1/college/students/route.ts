import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { listCollegeStudents } from "@/lib/college/students";
import { collegeStudentQuerySchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireCollegeSession("read", ACADEMIC_ROLES);
    const filters = readQuery(request, collegeStudentQuerySchema);
    return jsonOk(await listCollegeStudents(session.collegeId, filters));
  } catch (error) {
    return handleApiError(error);
  }
}
