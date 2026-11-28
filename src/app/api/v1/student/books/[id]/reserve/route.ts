import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { reserveBook } from "@/lib/student/library";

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
    return jsonOk(await reserveBook(session.userId, session.collegeId, id), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
