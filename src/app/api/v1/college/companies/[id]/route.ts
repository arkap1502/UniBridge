import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { PLACEMENT_ROLES, requireCollegeSession } from "@/lib/college/access";
import { setEmployerVerified } from "@/lib/college/placements";
import { employerVerifySchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Placement staff verify an employer after checking it directly. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", PLACEMENT_ROLES);
    const { id } = await params;
    const input = await readJson(request, employerVerifySchema);
    return jsonOk(
      await setEmployerVerified(session.collegeId, session.userId, id, input.verified),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
