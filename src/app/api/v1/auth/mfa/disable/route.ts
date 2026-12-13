import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, clientIp, handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { getAuthContext } from "@/lib/auth/session";
import { disableMfa, mfaRequiredFor, verifySecondFactor } from "@/lib/auth/mfa";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { recordAudit } from "@/lib/auth/audit";
import { mfaDisableSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Turning MFA off needs both the password and a current second factor. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, mfaDisableSchema);
    const ip = clientIp(request);

    const context = await getAuthContext();
    if (!context) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");

    const limit = await consumeRateLimit(
      `mfa:disable:${context.user.id}`,
      LIMITS.mfaPerUser.limit,
      LIMITS.mfaPerUser.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    if (mfaRequiredFor(context.user.role)) {
      throw new ApiError(
        403,
        "MFA_REQUIRED_FOR_ROLE",
        "Your role must keep two-step sign-in on. Contact the platform team.",
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: context.user.id },
      select: { passwordHash: true, totpEnabledAt: true },
    });
    if (!user?.totpEnabledAt) {
      throw new ApiError(409, "MFA_NOT_ON", "Two-step sign-in is not on for this account.");
    }
    if (!(await verifyPassword(user.passwordHash, input.password))) {
      throw new ApiError(422, "CURRENT_PASSWORD_WRONG", "Your password is not correct.", [
        { field: "password", message: "Your password is not correct." },
      ]);
    }
    if (!(await verifySecondFactor(context.user.id, input.code, "disable"))) {
      throw new ApiError(401, "MFA_CODE_INVALID", "That code is not correct.");
    }

    await disableMfa(context.user.id);
    await recordAudit({
      action: "auth.mfa.disabled",
      outcome: "SUCCESS",
      actorId: context.user.id,
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk({ disabled: true });
  } catch (error) {
    return handleApiError(error);
  }
}
