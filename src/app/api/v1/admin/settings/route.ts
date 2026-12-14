import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { assertRecentAuth, requireSuperAdmin } from "@/lib/admin/access";
import { getPlatformSettings, updatePlatformSettings } from "@/lib/admin/settings";
import { adminSettingsSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin("read");
    return jsonOk(await getPlatformSettings());
  } catch (error) {
    return handleApiError(error);
  }
}

/** Platform-wide configuration. Super admin only, confirmation and step-up. */
export async function PATCH(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireSuperAdmin("write");
    assertRecentAuth(session);
    const input = await readJson(request, adminSettingsSchema);
    return jsonOk(await updatePlatformSettings(session.userId, input));
  } catch (error) {
    return handleApiError(error);
  }
}
