import "server-only";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { createSession, dropPresentedSession, type SessionMeta } from "@/lib/auth/session";
import {
  claimMfaChallenge,
  issueMfaChallenge,
  readMfaChallenge,
  verifySecondFactor,
} from "@/lib/auth/mfa";
import { mfaRequiredFor } from "@/lib/auth/mfa";
import { securityAlert } from "@/lib/security-alerts";
import { checkTrustedDevice, rememberDevice } from "@/lib/admin/devices";
import { adminMfaRequired } from "@/lib/admin/access";
import { isAdminRole, isSuperAdmin, type AdminRole } from "@/lib/admin/policy";
import type { AdminLoginInput, AdminMfaInput } from "@/lib/validation/admin";

const GENERIC_FAILURE = "Those details do not match an admin account.";
const THROTTLE_THRESHOLD = 5;
const THROTTLE_MAX_MS = 15 * 60 * 1000;

export type AdminLoginOutcome =
  | { mfaRequired: false; role: AdminRole; collegeId: string | null }
  | {
      mfaRequired: true;
      purpose: "verify" | "enroll";
      challengeToken: string;
      expiresIn: number;
    };

/** Back-off after repeated wrong passwords; the right password always works. */
function throttleFor(failedLogins: number): Date | null {
  if (failedLogins < THROTTLE_THRESHOLD) return null;
  const step = failedLogins - THROTTLE_THRESHOLD;
  return new Date(Date.now() + Math.min(THROTTLE_MAX_MS, 30_000 * 2 ** Math.min(step, 6)));
}

async function openSession(
  userId: string,
  role: AdminRole,
  collegeId: string | null,
  meta: SessionMeta,
  action: string,
): Promise<{ mfaRequired: false; role: AdminRole; collegeId: string | null }> {
  await prisma.user.update({
    where: { id: userId },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  // Session rotation: never keep the cookie the browser presented to the form.
  await dropPresentedSession();
  await createSession(userId, meta, { verifiedAt: new Date() });
  await recordAudit({
    action,
    outcome: "SUCCESS",
    actorId: userId,
    ip: meta.ip,
    userAgent: meta.userAgent,
    collegeId,
  });
  return { mfaRequired: false, role, collegeId };
}

/**
 * Admin sign-in with email and password, then a second step.
 *
 * A trusted device skips the code step; a super admin must always hold MFA and
 * an admin without it is sent to forced enrolment instead of a session.
 */
export async function adminLogin(
  input: AdminLoginInput,
  meta: SessionMeta,
): Promise<AdminLoginOutcome> {
  const ipLimit = await consumeRateLimit(
    `admin-login:ip:${meta.ip}`,
    LIMITS.loginPerIp.limit,
    LIMITS.loginPerIp.windowMs,
  );
  if (!ipLimit.allowed) {
    await recordAudit({ action: "admin.login.rate_limited", outcome: "FAILURE", ip: meta.ip });
    throw tooManyRequests(ipLimit.retryAfterSeconds);
  }

  const emailLimit = await consumeRateLimit(
    `admin-login:email:${input.email}`,
    LIMITS.adminLoginPerEmail.limit,
    LIMITS.adminLoginPerEmail.windowMs,
  );
  if (!emailLimit.allowed) {
    await recordAudit({
      action: "admin.login.rate_limited",
      outcome: "FAILURE",
      ip: meta.ip,
      detail: "per-address limit",
    });
    throw tooManyRequests(emailLimit.retryAfterSeconds);
  }

  const user = await prisma.user.findFirst({
    where: { email: input.email, deletedAt: null },
    select: {
      id: true,
      passwordHash: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      failedLogins: true,
      totpEnabledAt: true,
      staff: { select: { collegeId: true, college: { select: { status: true } } } },
    },
  });

  // Always run one Argon2 verification, even without a user, to equalise timing.
  const passwordHash = user?.passwordHash ?? (await getDummyHash());
  const passwordOk = await verifyPassword(passwordHash, input.password);

  const roleIsAdmin = user !== null && isAdminRole(user.role);
  const accountOk =
    user !== null && passwordOk && roleIsAdmin && user.status === "ACTIVE" && user.emailVerifiedAt !== null;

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
            "admin.login.brute_force",
            `Admin account ${user.id} reached ${THROTTLE_THRESHOLD} wrong passwords from ${meta.ip}.`,
          );
        }
      }
      await recordAudit({
        action: "admin.login.failed",
        outcome: "FAILURE",
        actorId: user.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
      });
    } else {
      await recordAudit({
        action: "admin.login.failed",
        outcome: "FAILURE",
        ip: meta.ip,
        userAgent: meta.userAgent,
        detail: "no matching admin account",
      });
    }
    throw new ApiError(401, "AUTH_FAILED", GENERIC_FAILURE);
  }

  // A college admin is bound to a live, active college.
  const collegeId = isSuperAdmin(user.role) ? null : (user.staff?.collegeId ?? null);
  if (!isSuperAdmin(user.role)) {
    if (!collegeId || user.staff?.college?.status !== "ACTIVE") {
      await recordAudit({
        action: "admin.login.blocked",
        outcome: "FAILURE",
        actorId: user.id,
        ip: meta.ip,
        detail: "college not active",
      });
      throw new ApiError(401, "AUTH_FAILED", GENERIC_FAILURE);
    }
  }

  // The account check above guarantees this; the guard keeps the type honest
  // and closes the flow if the rule ever changes.
  const role = user.role;
  if (!isAdminRole(role)) {
    throw new ApiError(401, "AUTH_FAILED", GENERIC_FAILURE);
  }

  // 1. A device that already passed the second factor.
  const deviceId = await checkTrustedDevice(user.id);
  if (deviceId) {
    return openSession(user.id, role, collegeId, meta, "admin.login.trusted_device");
  }

  // 2. An enrolled account always gets the code step.
  if (user.totpEnabledAt) {
    await recordAudit({
      action: "admin.mfa.challenge",
      outcome: "SUCCESS",
      actorId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return {
      mfaRequired: true,
      purpose: "verify",
      challengeToken: issueMfaChallenge(user.id, "verify"),
      expiresIn: 300,
    };
  }

  // 3. No second factor yet. A super admin must enrol; a college admin does too
  //    wherever enrolment is enforced.
  if (adminMfaRequired(role) || mfaRequiredFor(role)) {
    await recordAudit({
      action: "admin.mfa.enrolment_required",
      outcome: "SUCCESS",
      actorId: user.id,
      ip: meta.ip,
    });
    return {
      mfaRequired: true,
      purpose: "enroll",
      challengeToken: issueMfaChallenge(user.id, "enroll"),
      expiresIn: 300,
    };
  }

  return openSession(user.id, role, collegeId, meta, "admin.login.succeeded");
}

/**
 * Second step for the admin portal. Reuses the signed one-time ticket, but
 * re-checks that the account is still an active administrator before a session
 * is opened, so a ticket from another flow cannot be spent here.
 */
export async function completeAdminMfa(
  input: AdminMfaInput,
  meta: SessionMeta,
): Promise<{ mfaRequired: false; role: AdminRole; collegeId: string | null }> {
  const ipLimit = await consumeRateLimit(
    `admin-mfa:ip:${meta.ip}`,
    LIMITS.mfaPerIp.limit,
    LIMITS.mfaPerIp.windowMs,
  );
  if (!ipLimit.allowed) throw tooManyRequests(ipLimit.retryAfterSeconds);

  const challenge = readMfaChallenge(input.challengeToken);
  if (challenge.p !== "verify") {
    throw new ApiError(400, "MFA_NOT_ENROLLED", "Finish setting up two-step sign-in first.");
  }

  const user = await prisma.user.findFirst({
    where: { id: challenge.u, deletedAt: null },
    select: {
      id: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
      staff: { select: { collegeId: true, college: { select: { status: true } } } },
    },
  });
  if (!user || !isAdminRole(user.role) || user.status !== "ACTIVE" || user.emailVerifiedAt === null) {
    throw new ApiError(403, "ADMIN_ONLY", "This account cannot sign in to the admin portal.");
  }

  const collegeId = isSuperAdmin(user.role) ? null : (user.staff?.collegeId ?? null);
  if (!isSuperAdmin(user.role) && (!collegeId || user.staff?.college?.status !== "ACTIVE")) {
    throw new ApiError(403, "COLLEGE_SUSPENDED", "Your college is suspended.");
  }

  const userLimit = await consumeRateLimit(
    `admin-mfa:user:${user.id}`,
    LIMITS.mfaPerUser.limit,
    LIMITS.mfaPerUser.windowMs,
  );
  if (!userLimit.allowed) {
    await securityAlert(
      "admin.mfa.rate_limited",
      `Repeated wrong second-factor codes for admin ${user.id} from ${meta.ip}.`,
    );
    throw tooManyRequests(userLimit.retryAfterSeconds);
  }

  if (!(await verifySecondFactor(user.id, input.code, "admin-login"))) {
    await recordAudit({
      action: "admin.mfa.failed",
      outcome: "FAILURE",
      actorId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new ApiError(401, "MFA_CODE_INVALID", "That code is not correct. Try the newest one.");
  }

  // Burn the ticket only after a valid code, so a typo does not restart login.
  await claimMfaChallenge(input.challengeToken);
  const result = await openSession(user.id, user.role, collegeId, meta, "admin.mfa.succeeded");

  if (input.rememberDevice) {
    await rememberDevice(user.id, meta);
  }
  return result;
}
