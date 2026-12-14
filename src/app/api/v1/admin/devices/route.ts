import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { forgetDeviceCookie, listTrustedDevices, revokeAllTrustedDevices } from "@/lib/admin/devices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAdmin("read");
    return jsonOk({ devices: await listTrustedDevices(session.userId) });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Forgets every remembered browser for the signed-in administrator. */
export async function DELETE(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const revoked = await revokeAllTrustedDevices(session.userId);
    await forgetDeviceCookie();
    return jsonOk({ revoked });
  } catch (error) {
    return handleApiError(error);
  }
}
