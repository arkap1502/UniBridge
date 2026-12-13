import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { claimMfaChallenge, completeMfaLogin, enableMfa } from "@/lib/auth/mfa";
import { resolveMfaActor } from "@/lib/auth/mfa-actor";
import { recordAudit } from "@/lib/auth/audit";
import { mfaEnableSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Step two: one valid code turns MFA on and returns the recovery codes once.
 * With a sign-in ticket the same call finishes the sign-in; with a session it
 * only changes the account settings.
 */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, mfaEnableSchema);
    const ip = clientIp(request);
    const actor = await resolveMfaActor(input.challengeToken);

    const limit = await consumeRateLimit(
      `mfa:enable:${actor.userId}`,
      LIMITS.mfaPerUser.limit,
      LIMITS.mfaPerUser.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    if (actor.viaChallenge && actor.purpose !== "enroll") {
      throw new ApiError(400, "MFA_ALREADY_ON", "This account already uses two-step sign-in.");
    }

    const result = await enableMfa(actor.userId, input.code);

    if (actor.viaChallenge) {
      await claimMfaChallenge(input.challengeToken!);
      await completeMfaLogin(
        actor.userId,
        { ip, userAgent: request.headers.get("user-agent") },
        "auth.mfa.enrolled",
      );
      return jsonOk({ ...result, redirectTo: "/dashboard" });
    }

    await recordAudit({ action: "auth.mfa.enrolled", outcome: "SUCCESS", actorId: actor.userId, ip });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
