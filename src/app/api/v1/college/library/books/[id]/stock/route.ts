import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { adjustBookStock } from "@/lib/college/library-stock";
import { stockAdjustSchema } from "@/lib/validation/college";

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
    const input = await readJson(request, stockAdjustSchema);
    return jsonOk(await adjustBookStock(session.collegeId, session.userId, id, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
