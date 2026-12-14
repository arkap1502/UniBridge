import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { decideAdminVerification } from "@/lib/admin/verifications";
import { adminVerificationSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Approve or reject one Student ID check, inside the admin's own college. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const { id } = await params;
    const input = await readJson(request, adminVerificationSchema);
    return jsonOk(await decideAdminVerification(session, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
