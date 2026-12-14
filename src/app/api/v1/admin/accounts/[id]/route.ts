import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { assertRecentAuth, requireAdmin } from "@/lib/admin/access";
import { getAdminAccount, updateAdminAccount } from "@/lib/admin/accounts";
import { adminAccountUpdateSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin("read");
    const { id } = await params;
    return jsonOk(await getAdminAccount(session, id));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Suspend, reactivate, change a staff role, or correct a Student ID. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const input = await readJson(request, adminAccountUpdateSchema);
    assertRecentAuth(session);
    const { id } = await params;
    return jsonOk(await updateAdminAccount(session, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
