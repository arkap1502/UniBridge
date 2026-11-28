import { handleApiError, jsonOk } from "@/lib/http";
import { requireCollegeSession } from "@/lib/college/access";
import { getCollegeOverview } from "@/lib/college/overview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession();
    const overview = await getCollegeOverview(session.collegeId);
    return jsonOk({
      ...overview,
      college: {
        id: session.collegeId,
        ...overview.college,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
