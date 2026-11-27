import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getJob } from "@/lib/student/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireStudentSession();
    const { id } = await params;
    return jsonOk(await getJob(session.userId, session.collegeId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
