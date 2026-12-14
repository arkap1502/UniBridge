import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { assertRecentAuth, requireSuperAdmin } from "@/lib/admin/access";
import { changeAdministratorRole } from "@/lib/admin/administrators";
import { adminRoleChangeSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Promotes or demotes a college administrator. Super admin only. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf(request);
    const session = await requireSuperAdmin("write");
    assertRecentAuth(session);
    const { id } = await params;
    const input = await readJson(request, adminRoleChangeSchema);
    return jsonOk(await changeAdministratorRole(session, id, input.role));
  } catch (error) {
    return handleApiError(error);
  }
}
