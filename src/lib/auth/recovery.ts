import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import { env } from "@/lib/env";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { checkPasswordPolicy, hashPassword, isBreachedPassword } from "@/lib/auth/password";
import { consumeEmailToken, issueEmailToken } from "@/lib/auth/tokens";
import {
  assertMailConfigured,
  MailDeliveryError,
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
} from "@/lib/mailer";
import { sha256 } from "@/lib/crypto";

/**
 * Always answers the same way, whether or not the address is registered.
 */
export async function requestPasswordReset(
  email: string,
  meta: { ip: string; userAgent: string | null },
): Promise<{ devResetUrl: string | null }> {
  const limit = await consumeRateLimit(
    `forgot:ip:${meta.ip}`,
    LIMITS.forgotPerIp.limit,
    LIMITS.forgotPerIp.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  // Checked before the lookup, so the answer cannot reveal whether the address
  // exists on a server that cannot send mail at all.
  assertMailConfigured();

  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (!user) {
    await recordAudit({ action: "auth.password.forgot", outcome: "FAILURE", ip: meta.ip });
    return { devResetUrl: null };
  }

  const token = await issueEmailToken(user.id, "RESET_PASSWORD");
  const url = `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`;

  try {
    await sendPasswordResetEmail(user.email, url);
  } catch (error) {
    // The token stays unused; the user can request again once mail recovers.
    await recordAudit({
      action: "auth.password.forgot_failed",
      outcome: "FAILURE",
      actorId: user.id,
      ip: meta.ip,
    });
    throw new ApiError(
      502,
      "EMAIL_DELIVERY_FAILED",
      error instanceof MailDeliveryError
        ? "We could not send the reset email right now. Try again in a few minutes."
        : "We could not send the reset email right now. Try again in a few minutes.",
    );
  }

  await recordAudit({
    action: "auth.password.forgot",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
  });

  return { devResetUrl: env.devLinkPreview ? url : null };
}

async function findResetTarget(rawToken: string) {
  return prisma.emailToken.findFirst({
    where: {
      tokenHash: sha256(rawToken),
      purpose: "RESET_PASSWORD",
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    include: {
      user: { include: { staff: true, student: true } },
    },
  });
}

/**
 * Validates the token and the new password before burning the token, so a
 * rejected password does not cost the user their reset link.
 */
export async function resetPassword(
  rawToken: string,
  password: string,
  meta: { ip: string; userAgent: string | null },
): Promise<void> {
  const limit = await consumeRateLimit(
    `reset:ip:${meta.ip}`,
    LIMITS.resetPerIp.limit,
    LIMITS.resetPerIp.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  const record = await findResetTarget(rawToken);
  if (!record || record.user.deletedAt) {
    throw new ApiError(400, "INVALID_TOKEN", "This reset link is invalid or has expired.");
  }

  const personalContext = {
    email: record.user.email,
    memberId: record.user.staff?.staffId ?? record.user.student?.rollNumber,
    fullName: record.user.staff?.fullName ?? record.user.student?.fullName,
  };

  const policy = checkPasswordPolicy(password, personalContext);
  if (!policy.ok) {
    throw new ApiError(422, "WEAK_PASSWORD", policy.message, [
      { field: "password", message: policy.message },
    ]);
  }
  if (await isBreachedPassword(password)) {
    throw new ApiError(422, "WEAK_PASSWORD", "That password has appeared in a data breach. Choose a new one.", [
      { field: "password", message: "That password has appeared in a data breach. Choose a new one." },
    ]);
  }

  const claimedUserId = await consumeEmailToken(rawToken, "RESET_PASSWORD");
  if (!claimedUserId || claimedUserId !== record.userId) {
    throw new ApiError(400, "INVALID_TOKEN", "This reset link is invalid or has expired.");
  }

  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        failedLogins: 0,
        lockedUntil: null,
        emailVerifiedAt: record.user.emailVerifiedAt ?? new Date(),
        status: record.user.status === "PENDING" ? "ACTIVE" : record.user.status,
      },
    }),
    // A password change ends every existing session.
    prisma.session.deleteMany({ where: { userId: record.userId } }),
  ]);

  await recordAudit({
    action: "auth.password.reset",
    outcome: "SUCCESS",
    actorId: record.userId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  await sendPasswordChangedEmail(record.user.email, new Date());
}
