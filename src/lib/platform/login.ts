import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { createSession, type SessionMeta } from "@/lib/auth/session";
import type { PlatformLoginInput } from "@/lib/validation/platform";

const GENERIC_FAILURE = "Those details do not match a platform account.";
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

/** Platform team sign-in. Separate from the college flow: no College ID is used. */
export async function platformLogin(input: PlatformLoginInput, meta: SessionMeta): Promise<void> {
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
      passwordHash: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      lockedUntil: true,
      failedLogins: true,
    },
  });

  const now = new Date();
  const locked = user !== null && user.lockedUntil !== null && user.lockedUntil > now;
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const passwordOk = await verifyPassword(passwordHash, input.password);

  const accountOk =
    user !== null &&
    !locked &&
    passwordOk &&
    user.role === "PLATFORM_ADMIN" &&
    user.status === "ACTIVE" &&
    user.emailVerifiedAt !== null;

  if (!accountOk) {
    if (user && !locked && !passwordOk) {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: { increment: 1 } },
        select: { failedLogins: true },
      });
      if (updated.failedLogins >= LOCKOUT_THRESHOLD) {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCKOUT_MS) },
        });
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

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: now },
    }),
    prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: now } } }),
  ]);

  await createSession(user.id, meta);
  await recordAudit({
    action: "platform.login.succeeded",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}
