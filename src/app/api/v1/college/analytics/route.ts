import { handleApiError, jsonOk } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { getCollegeAnalytics } from "@/lib/college/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession("read", ACADEMIC_ROLES);
    return jsonOk(await getCollegeAnalytics(session.collegeId));
  } catch (error) {
    return handleApiError(error);
  }
}
