import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { listCourses } from "@/lib/student/learn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await listCourses(session.userId, session.collegeId));
  } catch (error) {
    return handleApiError(error);
  }
}
