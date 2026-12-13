import { handleApiError, jsonOk } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { listVerificationQueue } from "@/lib/college/students";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession("read", ACADEMIC_ROLES);
    const rows = await listVerificationQueue(session.collegeId);
    return jsonOk({ rows, pending: rows.length });
  } catch (error) {
    return handleApiError(error);
  }
}
