import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { acceptInvite } from "@/lib/admin/administrators";
import { adminInviteAcceptSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Accepts an administrator invitation. Public by necessity, but it can only
 * create the account named by a live, single-use token, and it never grants a
 * role that was not already chosen by an authorized inviter.
 */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const ip = clientIp(request);
    const limit = await consumeRateLimit(
      `admin-invite-accept:${ip}`,
      LIMITS.adminInviteAccept.limit,
      LIMITS.adminInviteAccept.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    const input = await readJson(request, adminInviteAcceptSchema);
    const result = await acceptInvite(input, {
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk({ ...result, redirectTo: "/admin/login?notice=invite" });
  } catch (error) {
    return handleApiError(error);
  }
}
