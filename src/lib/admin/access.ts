import "server-only";

import { prisma } from "@/lib/db";
import { getAuthContext } from "@/lib/auth/session";
import { ApiError, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { mfaRequiredFor } from "@/lib/auth/mfa";
import { env } from "@/lib/env";
import { isAdminRole, isSuperAdmin, type AdminRole } from "@/lib/admin/policy";

export type AdminSession = {
  userId: string;
  email: string;
  name: string;
  role: AdminRole;
  /** Null for a super admin; the assigned college for a college admin. */
  collegeId: string | null;
  collegeName: string | null;
  sessionId: string;
  /** Last strong check on this session, used for step-up on sensitive actions. */
  verifiedAt: Date | null;
};

/**
 * A super admin must always hold a second factor. A college admin must hold one
 * wherever MFA is enforced (on by default in production).
 *
 * This is intentionally stricter than the general login rule: the requirement
 * is a property of the role, not of the environment the app happens to run in.
 */
export function adminMfaRequired(role: AdminRole): boolean {
  if (isSuperAdmin(role)) return true;
  return mfaRequiredFor(role);
}

/**
 * Resolves the signed-in administrator, or null. Used by pages: an ordinary
 * user and an unauthenticated visitor both get null and are redirected.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  const context = await getAuthContext();
  if (!context) return null;
  if (!isAdminRole(context.user.role)) return null;
  if (context.user.status !== "ACTIVE" || context.user.emailVerifiedAt === null) return null;

  if (!isSuperAdmin(context.user.role)) {
    if (!context.staff || !context.college) return null;
    if (context.college.status !== "ACTIVE") return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: context.user.id },
    select: { totpEnabledAt: true, staff: { select: { fullName: true } } },
  });
  if (!user) return null;

  const role = context.user.role;
  const needsMfa = adminMfaRequired(role);
  if (needsMfa && user.totpEnabledAt === null) return null;

  return {
    userId: context.user.id,
    email: context.user.email,
    name: user.staff?.fullName ?? context.user.email,
    role,
    collegeId: isSuperAdmin(role) ? null : (context.college?.id ?? null),
    collegeName: isSuperAdmin(role) ? null : (context.college?.name ?? null),
    sessionId: context.sessionId,
    verifiedAt: context.verifiedAt,
  };
}

/** Every admin API route goes through here. The role is checked on the server. */
export async function requireAdmin(kind: "read" | "write" = "read"): Promise<AdminSession> {
  const context = await getAuthContext();
  if (!context) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (!isAdminRole(context.user.role)) {
    throw new ApiError(403, "ADMIN_ONLY", "This area is for administrators.");
  }
  if (context.user.status !== "ACTIVE" || context.user.emailVerifiedAt === null) {
    throw new ApiError(403, "ACCOUNT_INACTIVE", "This account cannot sign in yet.");
  }
  if (!isSuperAdmin(context.user.role)) {
    if (!context.staff || !context.college) {
      throw new ApiError(403, "ADMIN_ONLY", "This area is for administrators.");
    }
    if (context.college.status !== "ACTIVE") {
      throw new ApiError(403, "COLLEGE_SUSPENDED", "Your college is suspended. Contact the platform team.");
    }
  }

  if (adminMfaRequired(context.user.role)) {
    const user = await prisma.user.findUnique({
      where: { id: context.user.id },
      select: { totpEnabledAt: true },
    });
    if (!user?.totpEnabledAt) {
      throw new ApiError(
        403,
        "ADMIN_MFA_REQUIRED",
        "Two-step sign-in is required for this account. Sign in again to finish setting it up.",
      );
    }
  }

  const config = kind === "write" ? LIMITS.adminWrite : LIMITS.adminRead;
  const limit = await consumeRateLimit(
    `admin:${kind}:${context.user.id}`,
    config.limit,
    config.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  return {
    userId: context.user.id,
    email: context.user.email,
    name: context.staff?.fullName ?? context.user.email,
    role: context.user.role,
    collegeId: isSuperAdmin(context.user.role) ? null : (context.college?.id ?? null),
    collegeName: isSuperAdmin(context.user.role) ? null : (context.college?.name ?? null),
    sessionId: context.sessionId,
    verifiedAt: context.verifiedAt,
  };
}

export async function requireSuperAdmin(kind: "read" | "write" = "read"): Promise<AdminSession> {
  const session = await requireAdmin(kind);
  if (!isSuperAdmin(session.role)) {
    throw new ApiError(403, "PLATFORM_ONLY", "This action is for the platform team.");
  }
  return session;
}

/** Sends a signed-in non-admin away from an admin page. */
export function adminKind(session: AdminSession): "SUPER" | "COLLEGE" {
  return isSuperAdmin(session.role) ? "SUPER" : "COLLEGE";
}

/** Step-up window for destructive actions: a recent second factor. */
export const RECENT_AUTH_MINUTES = 10;

export function hasRecentAuth(session: AdminSession): boolean {
  if (!session.verifiedAt) return false;
  return Date.now() - session.verifiedAt.getTime() <= RECENT_AUTH_MINUTES * 60 * 1000;
}

export function assertRecentAuth(session: AdminSession): void {
  if (hasRecentAuth(session)) return;
  throw new ApiError(
    403,
    "RECENT_AUTH_REQUIRED",
    "Confirm your identity with a current authenticator code before this action.",
  );
}

/** True when a second factor is technically possible on this deployment. */
export function mfaAvailable(): boolean {
  return !env.devAuthBypass;
}
