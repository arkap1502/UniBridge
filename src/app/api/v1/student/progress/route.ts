import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getProgressSummary } from "@/lib/student/progress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await getProgressSummary(session.userId));
  } catch (error) {
    return handleApiError(error);
  }
}
