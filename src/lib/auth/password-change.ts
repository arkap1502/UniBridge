import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { recordAudit } from "@/lib/auth/audit";
import { checkPasswordPolicy, hashPassword, isBreachedPassword, verifyPassword } from "@/lib/auth/password";
import { sendPasswordChangedEmail } from "@/lib/mailer";
import type { PasswordChangeInput } from "@/lib/validation/auth";

/**
 * Self-service password change for a signed-in user. The current password is
 * required, the new one goes through the same policy as registration, and every
 * other session is revoked so a stolen cookie stops working.
 */
export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: PasswordChangeInput,
  meta: { ip: string; userAgent: string | null },
): Promise<{ changed: true; otherSessionsSignedOut: number }> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      passwordHash: true,
      student: { select: { rollNumber: true, fullName: true } },
      staff: { select: { staffId: true, fullName: true } },
    },
  });
  if (!user) {
    throw new ApiError(404, "ACCOUNT_NOT_FOUND", "That account could not be found.");
  }

  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    await recordAudit({
      action: "auth.password.change_failed",
      outcome: "FAILURE",
      actorId: userId,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ApiError(422, "CURRENT_PASSWORD_WRONG", "Your current password is not correct.", [
      { field: "currentPassword", message: "Your current password is not correct." },
    ]);
  }

  const policy = checkPasswordPolicy(input.password, {
    email: user.email,
    memberId: user.staff?.staffId ?? user.student?.rollNumber,
    fullName: user.staff?.fullName ?? user.student?.fullName,
  });
  if (!policy.ok) {
    throw new ApiError(422, "WEAK_PASSWORD", policy.message, [
      { field: "password", message: policy.message },
    ]);
  }
  if (await isBreachedPassword(input.password)) {
    throw new ApiError(422, "WEAK_PASSWORD", "That password has appeared in a data breach.", [
      { field: "password", message: "That password has appeared in a data breach. Choose a new one." },
    ]);
  }

  const passwordHash = await hashPassword(input.password);
  const [, removed] = await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, failedLogins: 0, lockedUntil: null },
    }),
    prisma.session.deleteMany({ where: { userId: user.id, id: { not: currentSessionId } } }),
  ]);

  await recordAudit({
    action: "auth.password.changed",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  await sendPasswordChangedEmail(user.email, new Date());

  return { changed: true, otherSessionsSignedOut: removed.count };
}
