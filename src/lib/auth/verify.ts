import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { consumeEmailToken } from "@/lib/auth/tokens";

/**
 * Email verification is what turns a PENDING account into an ACTIVE one.
 * College accounts still wait for platform approval, which is checked at login.
 */
export async function verifyEmail(
  rawToken: string,
  meta: { ip: string; userAgent: string | null },
): Promise<{ role: string }> {
  const limit = await consumeRateLimit(
    `verify:ip:${meta.ip}`,
    LIMITS.verifyPerIp.limit,
    LIMITS.verifyPerIp.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  const userId = await consumeEmailToken(rawToken, "VERIFY_EMAIL");
  if (!userId) {
    await recordAudit({ action: "auth.email.verify_failed", outcome: "FAILURE", ip: meta.ip });
    throw new ApiError(
      400,
      "INVALID_TOKEN",
      "This verification link is invalid or has expired. Request a new one.",
    );
  }

  const user = await prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
  if (!user) {
    throw new ApiError(400, "INVALID_TOKEN", "This verification link is not valid any more.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      status: user.status === "PENDING" ? "ACTIVE" : user.status,
    },
  });

  await recordAudit({
    action: "auth.email.verified",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return { role: user.role };
}
