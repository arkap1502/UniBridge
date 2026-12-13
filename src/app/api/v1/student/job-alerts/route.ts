import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { createJobAlert, listJobAlerts } from "@/lib/student/job-alerts";
import { jobAlertSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await listJobAlerts(session.userId, session.collegeId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, jobAlertSchema);
    return jsonOk(await createJobAlert(session.userId, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
