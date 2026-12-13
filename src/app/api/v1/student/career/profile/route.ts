import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getCareerProfile, saveCareerProfile } from "@/lib/career/profile";
import { careerProfileSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await getCareerProfile(session.userId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, careerProfileSchema);
    return jsonOk(await saveCareerProfile(session.userId, input));
  } catch (error) {
    return handleApiError(error);
  }
}
