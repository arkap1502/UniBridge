import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { actOnReservation } from "@/lib/college/library-desk";
import { reservationActionSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);
    const { id } = await params;
    const input = await readJson(request, reservationActionSchema);
    return jsonOk(
      await actOnReservation(session.collegeId, session.userId, id, input.action, input.note),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
