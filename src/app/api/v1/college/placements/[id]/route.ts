import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { PLACEMENT_ROLES, requireCollegeSession } from "@/lib/college/access";
import { updateDrive } from "@/lib/college/placements";
import { opportunityUpdateSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", PLACEMENT_ROLES);
    const { id } = await params;
    const input = await readJson(request, opportunityUpdateSchema);
    return jsonOk(await updateDrive(session.collegeId, session.userId, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
