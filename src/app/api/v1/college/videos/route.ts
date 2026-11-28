import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { createCollegeVideo, listCollegeVideos } from "@/lib/college/videos";
import { videoCreateSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession();
    return jsonOk(await listCollegeVideos(session.collegeId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", ACADEMIC_ROLES);
    const input = await readJson(request, videoCreateSchema);
    return jsonOk(
      await createCollegeVideo(session.collegeId, session.userId, input),
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
