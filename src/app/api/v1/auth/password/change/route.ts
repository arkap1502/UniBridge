import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { getAuthContext } from "@/lib/auth/session";
import { changePassword } from "@/lib/auth/password-change";
import { passwordChangeSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Signed-in password change. Other devices are signed out. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, passwordChangeSchema);
    const context = await getAuthContext();
    if (!context) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");

    const limit = await consumeRateLimit(
      `password-change:${context.user.id}`,
      LIMITS.passwordChangePerUser.limit,
      LIMITS.passwordChangePerUser.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    const result = await changePassword(context.user.id, context.sessionId, input, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
