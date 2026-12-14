import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { recordAudit } from "@/lib/auth/audit";
import { prisma } from "@/lib/db";
import { clientIp, handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signs out every other session for the signed-in administrator. */
export async function DELETE(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const removed = await prisma.session.deleteMany({
      where: { userId: session.userId, id: { not: session.sessionId } },
    });
    await recordAudit({
      action: "admin.session.revoked_others",
      outcome: "SUCCESS",
      actorId: session.userId,
      ip: clientIp(request),
      detail: `${removed.count} session(s)`,
    });
    return jsonOk({ revoked: removed.count });
  } catch (error) {
    return handleApiError(error);
  }
}
