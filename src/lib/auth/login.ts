import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import type { LoginInput } from "@/lib/validation/auth";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { dropPresentedSession, createSession, type SessionMeta } from "@/lib/auth/session";
import { issueMfaChallenge, mfaRequiredFor } from "@/lib/auth/mfa";
import { securityAlert } from "@/lib/security-alerts";

const GENERIC_FAILURE = "Those details do not match an active account.";
const THROTTLE_THRESHOLD = 5;
const THROTTLE_MAX_MS = 15 * 60 * 1000;

export type LoginOutcome =
  | { mfaRequired: false }
  | { mfaRequired: true; challengeToken: string; purpose: "verify" | "enroll"; expiresIn: number };

/**
 * Back-off after repeated wrong passwords. It is checked only when the password
 * was wrong: a correct password always signs in, so an attacker cannot deny
 * service to a real user by sending five bad attempts.
 */
function throttleFor(failedLogins: number): Date | null {
  if (failedLogins < THROTTLE_THRESHOLD) return null;
  const step = failedLogins - THROTTLE_THRESHOLD;
  const delay = Math.min(THROTTLE_MAX_MS, 30_000 * 2 ** Math.min(step, 6));
  return new Date(Date.now() + delay);
}

/**
 * Signs a student or college staff member in with College ID + member ID +
 * password. Every failure path answers with the same message and comparable
 * timing so the endpoint cannot be used to discover which IDs exist.
 */
export async function login(input: LoginInput, meta: SessionMeta): Promise<LoginOutcome> {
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

  // Always run one Argon2 verification, even without a user, to equalise timing.
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const passwordOk = await verifyPassword(passwordHash, input.password);

  const accountReady =
    user !== null &&
    passwordOk &&
    user.status === "ACTIVE" &&
    user.emailVerifiedAt !== null;

  if (!accountReady) {
    if (user && !passwordOk) {
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: { increment: 1 } },
        select: { failedLogins: true },
      });
      const until = throttleFor(updated.failedLogins);
      if (until) {
        await prisma.user.update({ where: { id: user.id }, data: { lockedUntil: until } });
        await recordAudit({
          action: "auth.login.throttled",
          outcome: "FAILURE",
          actorId: user.id,
          ip: meta.ip,
          userAgent: meta.userAgent,
          detail: `after ${updated.failedLogins} failures`,
        });
        if (updated.failedLogins === THROTTLE_THRESHOLD) {
          await securityAlert(
            "auth.login.brute_force",
            `Account ${user.id} reached ${THROTTLE_THRESHOLD} wrong passwords from ${meta.ip}.`,
          );
        }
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

  // Second factor. College and platform admins are asked to enrol when
  // enforcement is on; anyone who already enrolled is challenged every time.
  if (user.totpEnabledAt) {
    await recordAudit({
      action: "auth.mfa.challenge",
      outcome: "SUCCESS",
      actorId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return {
      mfaRequired: true,
      challengeToken: issueMfaChallenge(user.id, "verify"),
      purpose: "verify",
      expiresIn: 300,
    };
  }
  if (mfaRequiredFor(user.role)) {
    await recordAudit({
      action: "auth.mfa.enrolment_required",
      outcome: "SUCCESS",
      actorId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return {
      mfaRequired: true,
      challengeToken: issueMfaChallenge(user.id, "enroll"),
      purpose: "enroll",
      expiresIn: 300,
    };
  }

  await finishLogin(user.id, meta);
  return { mfaRequired: false };
}

/** Clears counters, notes a new sign-in location, rotates the cookie and opens a session. */
export async function finishLogin(userId: string, meta: SessionMeta): Promise<void> {
  const previous = await prisma.session.findFirst({
    where: { userId },
    orderBy: { lastSeenAt: "desc" },
    select: { ip: true },
  });

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    }),
    // Opportunistic cleanup of sessions that already hit their absolute timeout.
    prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }),
  ]);

  if (previous?.ip && meta.ip !== "unknown" && previous.ip !== meta.ip) {
    await recordAudit({
      action: "auth.login.new_ip",
      outcome: "SUCCESS",
      actorId: userId,
      ip: meta.ip,
      target: previous.ip,
    });
  }

  // Session rotation: a cookie presented to the login form is never kept.
  await dropPresentedSession();
  await createSession(userId, meta);
  await recordAudit({
    action: "auth.login.succeeded",
    outcome: "SUCCESS",
    actorId: userId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}
