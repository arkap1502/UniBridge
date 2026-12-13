import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, handleApiError, jsonOk } from "@/lib/http";
import { getAuthContext } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signs out every device except the one that pressed the button. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const context = await getAuthContext();
    if (!context) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");

    const removed = await prisma.session.deleteMany({
      where: { userId: context.user.id, id: { not: context.sessionId } },
    });
    await recordAudit({
      action: "auth.sessions.revoked_all",
      outcome: "SUCCESS",
      actorId: context.user.id,
      detail: `${removed.count} other sessions`,
    });
    return jsonOk({ signedOut: removed.count });
  } catch (error) {
    return handleApiError(error);
  }
}
