import { handleApiError, jsonOk } from "@/lib/http";
import { PLACEMENT_ROLES, requireCollegeSession } from "@/lib/college/access";
import { listApplicants } from "@/lib/college/placements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireCollegeSession("read", PLACEMENT_ROLES);
    const { id } = await params;
    return jsonOk(await listApplicants(session.collegeId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
