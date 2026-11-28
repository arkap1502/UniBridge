import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { decideStudentVerification } from "@/lib/college/students";
import { verificationDecisionSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", ACADEMIC_ROLES);
    const { id } = await params;
    const input = await readJson(request, verificationDecisionSchema);
    return jsonOk(
      await decideStudentVerification(session.collegeId, session.userId, id, input),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
