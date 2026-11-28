import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { returnIssuedBook } from "@/lib/college/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);
    const { id } = await params;
    return jsonOk(await returnIssuedBook(session.collegeId, session.userId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
