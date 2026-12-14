import "server-only";

import { cookies } from "next/headers";

import { prisma } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { env } from "@/lib/env";
import { recordAudit } from "@/lib/auth/audit";

/**
 * Trusted device for the admin portal.
 *
 * A remembered browser skips the authenticator step on the next sign-in. The
 * browser holds a random token; the database holds only its SHA-256 hash. The
 * row is bound to one user, expires, can be revoked from the security page, and
 * is deleted when the account is suspended.
 */
const COOKIE = env.isProd ? "__Host-ub.admin.device" : "ub.admin.device";
const TTL_MS = 180 * 24 * 60 * 60 * 1000;

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

type DeviceMeta = { ip: string; userAgent: string | null };

function labelFor(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /Firefox\//.test(userAgent)
      ? "Firefox"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Safari\//.test(userAgent)
          ? "Safari"
          : "Browser";
  const os = /Windows/.test(userAgent)
    ? "Windows"
    : /Mac OS X/.test(userAgent)
      ? "macOS"
      : /Android/.test(userAgent)
        ? "Android"
        : /iPhone|iPad/.test(userAgent)
          ? "iOS"
          : /Linux/.test(userAgent)
            ? "Linux"
            : null;
  return os ? `${browser} on ${os}` : browser;
}

/** Creates the row and sets the browser cookie. Call only after full auth. */
export async function rememberDevice(userId: string, meta: DeviceMeta): Promise<void> {
  const token = randomToken(32);
  const created = await prisma.trustedDevice.create({
    data: {
      userId,
      tokenHash: sha256(token),
      label: labelFor(meta.userAgent),
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      expiresAt: new Date(Date.now() + TTL_MS),
    },
    select: { id: true },
  });

  const store = await cookies();
  store.set(COOKIE, `${created.id}.${token}`, cookieOptions(TTL_MS / 1000));

  await recordAudit({
    action: "admin.device.remembered",
    outcome: "SUCCESS",
    actorId: userId,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

/** Returns the device id when this browser is a live trusted device for the user. */
export async function checkTrustedDevice(userId: string): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;

  const separator = raw.indexOf(".");
  if (separator < 1) return null;
  const id = raw.slice(0, separator);
  const token = raw.slice(separator + 1);
  if (!token || token.length > 200) return null;

  const device = await prisma.trustedDevice.findFirst({
    where: {
      id,
      userId,
      tokenHash: sha256(token),
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });
  if (!device) return null;

  await prisma.trustedDevice.update({
    where: { id: device.id },
    data: { lastUsedAt: new Date() },
  });
  return device.id;
}

export async function forgetDeviceCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

export type TrustedDeviceRow = {
  id: string;
  label: string | null;
  ip: string | null;
  lastUsedAt: string;
  expiresAt: string;
};

export async function listTrustedDevices(userId: string): Promise<TrustedDeviceRow[]> {
  const rows = await prisma.trustedDevice.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: "desc" },
    take: 20,
    select: { id: true, label: true, ip: true, lastUsedAt: true, expiresAt: true },
  });
  return rows.map((row) => ({
    id: row.id,
    label: row.label,
    ip: row.ip,
    lastUsedAt: row.lastUsedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  }));
}

export async function revokeTrustedDevice(
  userId: string,
  deviceId: string,
  actorId = userId,
): Promise<boolean> {
  const revoked = await prisma.trustedDevice.updateMany({
    where: { id: deviceId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (revoked.count === 0) return false;
  await recordAudit({
    action: "admin.device.revoked",
    outcome: "SUCCESS",
    actorId,
    target: deviceId,
  });
  return true;
}

export async function revokeAllTrustedDevices(userId: string, actorId = userId): Promise<number> {
  const revoked = await prisma.trustedDevice.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await recordAudit({
    action: "admin.device.revoked_all",
    outcome: "SUCCESS",
    actorId,
    detail: `${revoked.count} device(s)`,
  });
  return revoked.count;
}
