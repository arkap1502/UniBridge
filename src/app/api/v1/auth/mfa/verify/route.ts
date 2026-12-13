import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  claimMfaChallenge,
  completeMfaLogin,
  readMfaChallenge,
  verifySecondFactor,
} from "@/lib/auth/mfa";
import { recordAudit } from "@/lib/auth/audit";
import { securityAlert } from "@/lib/security-alerts";
import { mfaVerifySchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Second step of sign-in: authenticator code or a one-time recovery code. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, mfaVerifySchema);
    const ip = clientIp(request);

    const ipLimit = await consumeRateLimit(
      `mfa:verify:ip:${ip}`,
      LIMITS.mfaPerIp.limit,
      LIMITS.mfaPerIp.windowMs,
    );
    if (!ipLimit.allowed) throw tooManyRequests(ipLimit.retryAfterSeconds);

    const challenge = readMfaChallenge(input.challengeToken);
    if (challenge.p !== "verify") {
      throw new ApiError(400, "MFA_NOT_ENROLLED", "Set up two-step sign-in first.");
    }

    const userLimit = await consumeRateLimit(
      `mfa:verify:user:${challenge.u}`,
      LIMITS.mfaPerUser.limit,
      LIMITS.mfaPerUser.windowMs,
    );
    if (!userLimit.allowed) {
      await securityAlert(
        "auth.mfa.rate_limited",
        `Repeated wrong second-factor codes for account ${challenge.u} from ${ip}.`,
      );
      throw tooManyRequests(userLimit.retryAfterSeconds);
    }

    if (!(await verifySecondFactor(challenge.u, input.code))) {
      await recordAudit({
        action: "auth.mfa.failed",
        outcome: "FAILURE",
        actorId: challenge.u,
        ip,
        userAgent: request.headers.get("user-agent"),
      });
      throw new ApiError(
        401,
        "MFA_CODE_INVALID",
        "That code is not correct. Check your authenticator app and try again.",
      );
    }

    // Burn the ticket only after a valid code, so a typo does not force the
    // student back to the password form.
    await claimMfaChallenge(input.challengeToken);
    await completeMfaLogin(
      challenge.u,
      { ip, userAgent: request.headers.get("user-agent") },
      "auth.mfa.succeeded",
    );
    return jsonOk({ redirectTo: "/dashboard" });
  } catch (error) {
    return handleApiError(error);
  }
}
