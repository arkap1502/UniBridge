import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { createSession, dropPresentedSession, type SessionMeta } from "@/lib/auth/session";
import { issueMfaChallenge, mfaRequiredFor } from "@/lib/auth/mfa";
import type { PlatformLoginInput } from "@/lib/validation/platform";
import type { LoginOutcome } from "@/lib/auth/login";
import { securityAlert } from "@/lib/security-alerts";

const GENERIC_FAILURE = "Those details do not match a platform account.";
const THROTTLE_THRESHOLD = 5;
const THROTTLE_MAX_MS = 15 * 60 * 1000;

function throttleFor(failedLogins: number): Date | null {
  if (failedLogins < THROTTLE_THRESHOLD) return null;
  const step = failedLogins - THROTTLE_THRESHOLD;
  return new Date(Date.now() + Math.min(THROTTLE_MAX_MS, 30_000 * 2 ** Math.min(step, 6)));
}

/** Platform team sign-in. Separate from the college flow: no College ID is used. */
export async function platformLogin(
  input: PlatformLoginInput,
  meta: SessionMeta,
): Promise<LoginOutcome> {
  const ipLimit = await consumeRateLimit(
    `platform-login:ip:${meta.ip}`,
    LIMITS.loginPerIp.limit,
    LIMITS.loginPerIp.windowMs,
  );
  if (!ipLimit.allowed) {
    await recordAudit({ action: "platform.login.rate_limited", outcome: "FAILURE", ip: meta.ip });
    throw tooManyRequests(ipLimit.retryAfterSeconds);
  }

  const user = await prisma.user.findFirst({
    where: { email: input.email, deletedAt: null },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      lockedUntil: true,
      failedLogins: true,
      totpEnabledAt: true,
    },
  });

  const now = new Date();
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const passwordOk = await verifyPassword(passwordHash, input.password);

  // The password is checked before the throttle, so the lock can never deny a
  // legitimate sign-in with the right password.
  const accountOk =
    user !== null &&
    passwordOk &&
    user.role === "PLATFORM_ADMIN" &&
    user.status === "ACTIVE" &&
    user.emailVerifiedAt !== null;

  if (!accountOk) {
    if (user && !passwordOk) {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: { increment: 1 } },
        select: { failedLogins: true },
      });
      const until = throttleFor(updated.failedLogins);
      if (until) {
        await prisma.user.update({ where: { id: user.id }, data: { lockedUntil: until } });
        if (updated.failedLogins === THROTTLE_THRESHOLD) {
          await securityAlert(
            "platform.login.brute_force",
            `Platform account ${user.id} reached ${THROTTLE_THRESHOLD} wrong passwords from ${meta.ip}.`,
          );
        }
      }
    }
    await recordAudit({
      action: "platform.login.failed",
      outcome: "FAILURE",
      actorId: user?.id ?? null,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ApiError(401, "AUTH_FAILED", GENERIC_FAILURE);
  }

  if (user.totpEnabledAt) {
    return {
      mfaRequired: true,
      challengeToken: issueMfaChallenge(user.id, "verify"),
      purpose: "verify",
      expiresIn: 300,
    };
  }
  if (mfaRequiredFor(user.role)) {
    return {
      mfaRequired: true,
      challengeToken: issueMfaChallenge(user.id, "enroll"),
      purpose: "enroll",
      expiresIn: 300,
    };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: now },
  });
  await prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: now } } });
  await dropPresentedSession();
  await createSession(user.id, meta);
  await recordAudit({
    action: "platform.login.succeeded",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { mfaRequired: false };
}
