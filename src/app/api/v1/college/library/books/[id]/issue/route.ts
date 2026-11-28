import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { issueBookToStudent } from "@/lib/college/library";
import { issueBookSchema } from "@/lib/validation/college";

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
    const input = await readJson(request, issueBookSchema);
    return jsonOk(
      await issueBookToStudent(session.collegeId, session.userId, id, input),
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
