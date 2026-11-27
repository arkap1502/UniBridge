import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getDailyTest, submitDailyTest } from "@/lib/student/daily-test";
import { submitTestSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await getDailyTest(session.userId, session.domain));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, submitTestSchema);
    return jsonOk(await submitDailyTest(session.userId, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
