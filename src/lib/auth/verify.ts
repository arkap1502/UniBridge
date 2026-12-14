import "server-only";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { sha256 } from "@/lib/crypto";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { consumeEmailToken, issueEmailToken } from "@/lib/auth/tokens";
import { assertMailConfigured, MailDeliveryError, sendVerificationEmail } from "@/lib/mailer";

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

/**
 * Sends a fresh verification link for a pending account.
 *
 * The response is deliberately identical whether or not the address exists, is
 * already verified or is suspended, so this endpoint cannot be used to discover
 * accounts. A new token invalidates any older unused one.
 */
export async function resendVerification(
  email: string,
  meta: { ip: string; userAgent: string | null },
): Promise<{ devVerificationUrl: string | null }> {
  const ipLimit = await consumeRateLimit(
    `verify:resend:ip:${meta.ip}`,
    LIMITS.resendVerifyPerIp.limit,
    LIMITS.resendVerifyPerIp.windowMs,
  );
  if (!ipLimit.allowed) throw tooManyRequests(ipLimit.retryAfterSeconds);

  // Hash the address so the counter table holds no plain personal data.
  const addressLimit = await consumeRateLimit(
    `verify:resend:email:${sha256(email)}`,
    LIMITS.resendVerifyPerAddress.limit,
    LIMITS.resendVerifyPerAddress.windowMs,
  );
  if (!addressLimit.allowed) throw tooManyRequests(addressLimit.retryAfterSeconds);

  // A deployment with no working mail must say so, not claim a send.
  assertMailConfigured();

  const user = await prisma.user.findFirst({
    where: { email, deletedAt: null },
    include: { student: true, staff: true },
  });

  // Only an account still waiting on its first confirmation gets a new link.
  if (!user || user.emailVerifiedAt !== null || user.status !== "PENDING") {
    await recordAudit({
      action: "auth.email.resend",
      outcome: "FAILURE",
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { devVerificationUrl: null };
  }

  const token = await issueEmailToken(user.id, "VERIFY_EMAIL");
  const url = `${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const fullName = user.student?.fullName ?? user.staff?.fullName ?? "there";

  try {
    await sendVerificationEmail(user.email, fullName, url);
  } catch (error) {
    await recordAudit({
      action: "auth.email.resend_failed",
      outcome: "FAILURE",
      actorId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ApiError(
      502,
      "EMAIL_DELIVERY_FAILED",
      error instanceof MailDeliveryError
        ? "We could not send the email right now. Try again in a few minutes."
        : "We could not send the email right now. Try again in a few minutes.",
    );
  }

  await recordAudit({
    action: "auth.email.resend",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return { devVerificationUrl: env.devLinkPreview ? url : null };
}
