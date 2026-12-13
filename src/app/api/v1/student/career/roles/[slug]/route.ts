import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getCareerRoleDetail } from "@/lib/career/intelligence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await requireStudentSession();
    const { slug } = await params;
    return jsonOk(await getCareerRoleDetail(session.userId, session.collegeId, slug));
  } catch (error) {
    return handleApiError(error);
  }
}
