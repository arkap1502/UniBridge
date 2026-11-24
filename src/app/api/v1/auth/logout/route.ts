import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { destroySession, getAuthContext } from "@/lib/auth/session";
import { recordAudit } from "@/lib/auth/audit";
import { clientIp, handleApiError, jsonOk } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const context = await getAuthContext();
    await destroySession();

    if (context) {
      await recordAudit({
        action: "auth.logout",
        outcome: "SUCCESS",
        actorId: context.user.id,
        ip: clientIp(request),
      });
    }

    return jsonOk({ redirectTo: "/login?notice=signedout" });
  } catch (error) {
    return handleApiError(error);
  }
}
