import "server-only";

import { cookies } from "next/headers";

import { prisma } from "@/lib/db";
import { hmac, safeEqual, sha256 } from "@/lib/crypto";
import { ApiError } from "@/lib/http";
import { env } from "@/lib/env";
import { recordAudit } from "@/lib/auth/audit";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import {
  decodeChallenge,
  encodeChallenge,
  isChallengeExpired,
  MFA_CHALLENGE_CLAIM_MS,
  MFA_CHALLENGE_TTL_SECONDS,
  type ChallengePayload,
  type MfaPurpose,
} from "@/lib/auth/mfa-ticket";
import { createSession, dropPresentedSession, type SessionMeta } from "@/lib/auth/session";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  normaliseRecoveryCode,
  otpauthUri,
  verifyTotp,
  verifyTotpStep,
} from "@/lib/auth/totp";

/**
 * Roles that must hold a second factor when MFA is enforced. Placement officers
 * and librarians are included because they can change placement outcomes and
 * student library records, not just read them.
 */
export const PRIVILEGED_ROLES = [
  "PLATFORM_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT",
  "LIBRARIAN",
] as const;

export type { MfaPurpose };

function sign(body: string): string {
  return hmac(env.sessionSecret, `mfa:${body}`);
}

/**
 * A short-lived signed ticket issued only after the password was correct. It is
 * not a session: it can do nothing except finish this one sign-in.
 */
export function issueMfaChallenge(userId: string, purpose: MfaPurpose): string {
  const body = encodeChallenge({
    u: userId,
    p: purpose,
    e: Math.floor(Date.now() / 1000) + MFA_CHALLENGE_TTL_SECONDS,
  });
  return `${body}.${sign(body)}`;
}

export function readMfaChallenge(token: string): ChallengePayload {
  const [body, signature] = token.split(".");
  if (!body || !signature) {
    throw new ApiError(401, "MFA_CHALLENGE_INVALID", "Start signing in again.");
  }
  if (!safeEqual(sign(body), signature)) {
    throw new ApiError(401, "MFA_CHALLENGE_INVALID", "Start signing in again.");
  }

  // The payload is attacker-influenced until the signature has been checked,
  // then still type-checked: a ticket must carry a real user id, a known purpose
  // and a numeric expiry, or it is treated as garbage.
  const payload = decodeChallenge(body);
  if (!payload) {
    throw new ApiError(401, "MFA_CHALLENGE_INVALID", "Start signing in again.");
  }
  if (isChallengeExpired(payload, Date.now())) {
    throw new ApiError(401, "MFA_CHALLENGE_EXPIRED", "That step took too long. Sign in again.");
  }
  return payload;
}

/**
 * A ticket is a bearer value once issued, so it must work exactly once. The
 * claim is an atomic counter keyed by the ticket hash, which is shared across
 * instances and expires with the ticket itself.
 */
export async function claimMfaChallenge(token: string): Promise<void> {
  const claim = await consumeRateLimit(
    `mfa:challenge:${sha256(token)}`,
    1,
    // Double the ticket lifetime, in milliseconds, so the counter cannot reset
    // while the ticket can still pass its expiry check.
    MFA_CHALLENGE_CLAIM_MS,
  );
  if (!claim.allowed) {
    throw new ApiError(
      401,
      "MFA_CHALLENGE_USED",
      "That sign-in step was already used. Start signing in again.",
    );
  }
}

export function mfaRequiredFor(role: string): boolean {
  if (!env.mfaEnforced) return false;
  return (PRIVILEGED_ROLES as readonly string[]).includes(role);
}

export type MfaStatus = {
  enabled: boolean;
  required: boolean;
  recoveryCodesLeft: number;
};

export async function getMfaStatus(userId: string): Promise<MfaStatus> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, totpEnabledAt: true, totpRecoveryHashes: true },
  });
  if (!user) throw new ApiError(404, "ACCOUNT_NOT_FOUND", "That account could not be found.");
  return {
    enabled: user.totpEnabledAt !== null,
    required: mfaRequiredFor(user.role),
    recoveryCodesLeft: user.totpRecoveryHashes.length,
  };
}

/**
 * Creates a secret for the account but leaves MFA off until one valid code has
 * been seen, so a mis-scanned QR code cannot lock the owner out.
 */
export async function beginMfaSetup(userId: string): Promise<{
  secret: string;
  otpauthUri: string;
  account: string;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, totpEnabledAt: true },
  });
  if (!user) throw new ApiError(404, "ACCOUNT_NOT_FOUND", "That account could not be found.");
  if (user.totpEnabledAt) {
    throw new ApiError(409, "MFA_ALREADY_ON", "Two-step sign-in is already on for this account.");
  }

  const secret = generateTotpSecret();
  await prisma.user.update({ where: { id: userId }, data: { totpSecret: secret } });
  return { secret, otpauthUri: otpauthUri(secret, user.email), account: user.email };
}

/**
 * Recovery codes are short enough that a plain hash would be cheap to brute
 * force if the database leaked. They are keyed with the server secret instead.
 */
function recoveryHash(code: string): string {
  return hmac(env.sessionSecret, `recovery:${normaliseRecoveryCode(code)}`);
}

function hashesOf(codes: string[]): string[] {
  return codes.map(recoveryHash);
}

export async function enableMfa(userId: string, code: string): Promise<{ recoveryCodes: string[] }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { totpSecret: true, totpEnabledAt: true },
  });
  if (!user?.totpSecret) {
    throw new ApiError(409, "MFA_SETUP_MISSING", "Start the two-step setup first.");
  }
  if (user.totpEnabledAt) {
    throw new ApiError(409, "MFA_ALREADY_ON", "Two-step sign-in is already on for this account.");
  }
  if (!verifyTotp(user.totpSecret, code)) {
    throw new ApiError(422, "MFA_CODE_INVALID", "That code is not correct. Try the newest one.");
  }

  const recoveryCodes = generateRecoveryCodes();
  await prisma.user.update({
    where: { id: userId },
    data: {
      totpEnabledAt: new Date(),
      totpRecoveryHashes: hashesOf(recoveryCodes),
    },
  });
  await recordAudit({ action: "auth.mfa.enabled", outcome: "SUCCESS", actorId: userId });
  return { recoveryCodes };
}

/** Accepts a 6-digit authenticator code or one unused recovery code. */
export async function verifySecondFactor(
  userId: string,
  code: string,
  scope = "login",
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { totpSecret: true, totpEnabledAt: true, totpRecoveryHashes: true },
  });
  if (!user?.totpSecret || !user.totpEnabledAt) return false;

  const trimmed = code.trim();
  const compact = trimmed.replace(/\s+/g, "");
  if (/^\d{6}$/.test(compact)) {
    // Each 30-second step may be accepted once per action. Without this, a code
    // observed once (shoulder-surf, proxied request, stolen log) could be
    // replayed for the rest of its validity window. The scope is part of the
    // key so a fresh sign-in does not also spend the code needed to change
    // security settings in the same minute.
    const step = verifyTotpStep(user.totpSecret, compact);
    if (step === null) return false;
    const claim = await consumeRateLimit(`mfa:totp:${scope}:${userId}:${step}`, 1, 90_000);
    return claim.allowed;
  }

  const hash = recoveryHash(trimmed);
  if (!user.totpRecoveryHashes.includes(hash)) return false;

  // Single use: drop the matching hash before the session is created.
  const remaining = user.totpRecoveryHashes.filter((row) => row !== hash);
  const claimed = await prisma.user.updateMany({
    where: { id: userId, totpRecoveryHashes: { has: hash } },
    data: { totpRecoveryHashes: remaining },
  });
  return claimed.count === 1;
}

export async function disableMfa(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { totpSecret: null, totpEnabledAt: null, totpRecoveryHashes: [] },
  });
  await recordAudit({ action: "auth.mfa.disabled", outcome: "SUCCESS", actorId: userId });
}

/** Ends a verified second step by opening the real session. */
export async function completeMfaLogin(
  userId: string,
  meta: SessionMeta,
  action: string,
): Promise<void> {
  // The account may have been suspended or deleted between the password step
  // and the code step. Re-check the live row before issuing a session.
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { id: true, status: true, emailVerifiedAt: true },
  });
  if (!user || user.status !== "ACTIVE" || user.emailVerifiedAt === null) {
    throw new ApiError(403, "ACCOUNT_INACTIVE", "This account cannot sign in.");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  // Rotate at the authentication boundary: never keep a cookie that was
  // presented to the login form, even when the password step issued a ticket.
  await dropPresentedSession();
  await createSession(userId, meta);
  await recordAudit({
    action,
    outcome: "SUCCESS",
    actorId: userId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

/** The session cookie name, so a challenge page can tell signed-in users apart. */
export async function hasSessionCookie(): Promise<boolean> {
  const store = await cookies();
  return Boolean(store.get(env.isProd ? "__Host-ub.sid" : "ub.sid")?.value);
}
