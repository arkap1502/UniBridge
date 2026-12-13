import { handleApiError, jsonOk } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { getCollegeStudent } from "@/lib/college/students";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireCollegeSession("read", ACADEMIC_ROLES);
    const { id } = await params;
    return jsonOk(await getCollegeStudent(session.collegeId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
