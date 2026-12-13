import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson, readQuery } from "@/lib/http";
import { PLACEMENT_ROLES, requireCollegeSession } from "@/lib/college/access";
import { createDrive, getPlacementBoard } from "@/lib/college/placements";
import { opportunitySchema, placementQuerySchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireCollegeSession("read", PLACEMENT_ROLES);
    const filters = readQuery(request, placementQuerySchema);
    return jsonOk(await getPlacementBoard(session.collegeId, filters));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", PLACEMENT_ROLES);
    const input = await readJson(request, opportunitySchema);
    return jsonOk(await createDrive(session.collegeId, session.userId, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
