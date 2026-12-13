import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { beginMfaSetup, getMfaStatus } from "@/lib/auth/mfa";
import { resolveMfaActor } from "@/lib/auth/mfa-actor";
import { mfaSetupSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Step one: returns a new secret and its otpauth link. MFA stays off until enable. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, mfaSetupSchema);
    const actor = await resolveMfaActor(input.challengeToken);

    const limit = await consumeRateLimit(
      `mfa:setup:${actor.userId}`,
      LIMITS.mfaPerUser.limit,
      LIMITS.mfaPerUser.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    const status = await getMfaStatus(actor.userId);
    if (status.enabled) {
      throw new ApiError(409, "MFA_ALREADY_ON", "Two-step sign-in is already on for this account.");
    }

    const setup = await beginMfaSetup(actor.userId);
    return jsonOk({ ...setup, viaChallenge: actor.viaChallenge });
  } catch (error) {
    return handleApiError(error);
  }
}
