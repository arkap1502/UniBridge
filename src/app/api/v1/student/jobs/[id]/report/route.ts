import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { reportJob } from "@/lib/student/job-search";
import { jobReportSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const { id } = await params;
    const input = await readJson(request, jobReportSchema);
    return jsonOk(
      await reportJob(session.userId, session.collegeId, id, {
        reason: input.reason,
        detail: input.detail,
      }),
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
