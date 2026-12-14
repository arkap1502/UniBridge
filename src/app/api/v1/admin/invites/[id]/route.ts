import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { revokeInvite } from "@/lib/admin/administrators";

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
    await revokeInvite(session, id);
    return jsonOk({ revoked: true });
  } catch (error) {
    return handleApiError(error);
  }
}
