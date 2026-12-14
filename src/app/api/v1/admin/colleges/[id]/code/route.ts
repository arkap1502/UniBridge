import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { assertRecentAuth, requireSuperAdmin } from "@/lib/admin/access";
import { reissueCollegeCode } from "@/lib/admin/colleges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Issues a new College ID. The previous code stops working immediately. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf(request);
    const session = await requireSuperAdmin("write");
    assertRecentAuth(session);
    const { id } = await params;
    return jsonOk(await reissueCollegeCode(session, id));
  } catch (error) {
    return handleApiError(error);
  }
}
