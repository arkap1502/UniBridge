import { handleApiError, jsonOk } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { listBookRequests } from "@/lib/college/library-desk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession("read", LIBRARY_ROLES);
    return jsonOk({ requests: await listBookRequests(session.collegeId) });
  } catch (error) {
    return handleApiError(error);
  }
}
