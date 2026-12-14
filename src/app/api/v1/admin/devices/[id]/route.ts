import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { revokeTrustedDevice } from "@/lib/admin/devices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const { id } = await params;
    // Scoped to the signed-in user, so an id from elsewhere revokes nothing.
    const revoked = await revokeTrustedDevice(session.userId, id);
    return jsonOk({ revoked });
  } catch (error) {
    return handleApiError(error);
  }
}
