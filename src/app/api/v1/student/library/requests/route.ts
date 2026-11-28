import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { myBookRequests, requestBook } from "@/lib/student/library";
import { bookRequestSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk({ requests: await myBookRequests(session.userId) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, bookRequestSchema);
    return jsonOk(await requestBook(session.userId, session.collegeId, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
