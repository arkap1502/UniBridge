import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { toggleSavedJob } from "@/lib/student/jobs";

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
    return jsonOk(await toggleSavedJob(session.userId, session.collegeId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
