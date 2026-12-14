import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { assertRecentAuth, requireAdmin, requireSuperAdmin } from "@/lib/admin/access";
import {
  decideAdminCollege,
  getAdminCollege,
  updateAdminCollegeProfile,
} from "@/lib/admin/colleges";
import { adminCollegeDecisionSchema, adminCollegeProfileSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdmin("read");
    const { id } = await params;
    return jsonOk(await getAdminCollege(session, id));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Approve, reject, suspend or reactivate. Confirmation plus recent auth. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf(request);
    const session = await requireSuperAdmin("write");
    assertRecentAuth(session);
    const { id } = await params;
    const input = await readJson(request, adminCollegeDecisionSchema);
    return jsonOk(await decideAdminCollege(session, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Profile corrections. A college admin may edit only their own college. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const { id } = await params;
    const input = await readJson(request, adminCollegeProfileSchema);
    return jsonOk(await updateAdminCollegeProfile(session, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
