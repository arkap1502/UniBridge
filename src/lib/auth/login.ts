import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import type { LoginInput } from "@/lib/validation/auth";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { createSession, type SessionMeta } from "@/lib/auth/session";

const GENERIC_FAILURE = "Those details do not match an active account.";
const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

/**
 * Signs a student or college staff member in with College ID + member ID +
 * password. Every failure path answers with the same message and comparable
 * timing so the endpoint cannot be used to discover which IDs exist.
 */
export async function login(input: LoginInput, meta: SessionMeta): Promise<void> {
  const ipLimit = await consumeRateLimit(
    `login:ip:${meta.ip}`,
    LIMITS.loginPerIp.limit,
    LIMITS.loginPerIp.windowMs,
  );
  if (!ipLimit.allowed) {
    await recordAudit({ action: "auth.login.rate_limited", outcome: "FAILURE", ip: meta.ip });
    throw tooManyRequests(ipLimit.retryAfterSeconds);
  }

  const organisationLimit = await consumeRateLimit(
    `login:org:${input.collegeId}`,
    LIMITS.loginPerOrganisation.limit,
    LIMITS.loginPerOrganisation.windowMs,
  );
  if (!organisationLimit.allowed) {
    await recordAudit({
      action: "auth.login.rate_limited",
      outcome: "FAILURE",
      target: input.collegeId,
      ip: meta.ip,
    });
    throw tooManyRequests(organisationLimit.retryAfterSeconds);
  }

  const college = await prisma.college.findUnique({ where: { code: input.collegeId } });
  const usableCollege = college && !["SUSPENDED", "REJECTED"].includes(college.status) ? college : null;

  const member =
    usableCollege === null
      ? null
      : input.role === "STUDENT"
        ? await prisma.student.findUnique({
            where: {
              collegeId_rollNumber: {
                collegeId: usableCollege.id,
                rollNumber: input.memberId,
              },
            },
            include: { user: true },
          })
        : await prisma.collegeStaff.findUnique({
            where: {
              collegeId_staffId: {
                collegeId: usableCollege.id,
                staffId: input.memberId,
              },
            },
            include: { user: true },
          });

  const user = member?.user && !member.user.deletedAt ? member.user : null;
  const now = new Date();
  const locked = user !== null && user.lockedUntil !== null && user.lockedUntil > now;

  // Always run one Argon2 verification, even without a user, to equalise timing.
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const passwordOk = await verifyPassword(passwordHash, input.password);

  const accountOk =
    user !== null &&
    !locked &&
    passwordOk &&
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
      await recordAudit({
        action: "auth.login.failed",
        outcome: "FAILURE",
        actorId: user.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
    } else {
      await recordAudit({
        action: "auth.login.failed",
        outcome: "FAILURE",
        target: input.role === "STUDENT" ? "student" : "college_staff",
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
    }
    throw new ApiError(401, "AUTH_FAILED", GENERIC_FAILURE);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: now },
    }),
    // Opportunistic cleanup of sessions that already hit their absolute timeout.
    prisma.session.deleteMany({ where: { userId: user.id, expiresAt: { lt: now } } }),
  ]);

  await createSession(user.id, meta);
  await recordAudit({
    action: "auth.login.succeeded",
    outcome: "SUCCESS",
    actorId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}
