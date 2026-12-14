import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { recordAudit } from "@/lib/auth/audit";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { markSessionVerified } from "@/lib/auth/session";
import { verifySecondFactor } from "@/lib/auth/mfa";
import { ApiError, clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { adminStepUpSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Confirms a current authenticator code and refreshes the session's strong-check
 * time. Sensitive actions ask for this when the last check is more than ten
 * minutes old. It never starts a new session or changes a role.
 */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const input = await readJson(request, adminStepUpSchema);
    const ip = clientIp(request);

    const limit = await consumeRateLimit(
      `admin-step-up:${session.userId}`,
      LIMITS.adminStepUp.limit,
      LIMITS.adminStepUp.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    if (!(await verifySecondFactor(session.userId, input.code, "admin-step-up"))) {
      await recordAudit({
        action: "admin.step_up.failed",
        outcome: "FAILURE",
        actorId: session.userId,
        ip,
        userAgent: request.headers.get("user-agent"),
      });
      throw new ApiError(401, "MFA_CODE_INVALID", "That code is not correct. Try the newest one.");
    }

    await markSessionVerified(session.sessionId);
    await recordAudit({
      action: "admin.step_up.succeeded",
      outcome: "SUCCESS",
      actorId: session.userId,
      ip,
      collegeId: session.collegeId,
    });
    return jsonOk({ verified: true, expiresInMinutes: 10 });
  } catch (error) {
    return handleApiError(error);
  }
}
