import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getResume, saveResume } from "@/lib/student/resume";
import { resumeSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await getResume(session.userId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, resumeSchema);
    return jsonOk(await saveResume(session.userId, input));
  } catch (error) {
    return handleApiError(error);
  }
}
