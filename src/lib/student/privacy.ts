import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import type { PrivacyInput } from "@/lib/validation/student";

export type PrivacySettings = {
  shareResumeWithEmployers: boolean;
  showOnLeaderboard: boolean;
  allowMentorHistory: boolean;
};

export type SessionRow = {
  id: string;
  device: string;
  ip: string | null;
  lastActive: string;
  current: boolean;
};

function deviceOf(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Chrome\//.test(userAgent)
        ? "Chrome"
        : /Firefox\//.test(userAgent)
          ? "Firefox"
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
            : "Unknown OS";
  return `${browser} · ${os}`;
}

function relativeTime(date: Date): string {
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(date);
}

async function settingsOf(userId: string): Promise<PrivacySettings> {
  const row = await prisma.studentPrivacy.upsert({
    where: { studentId: userId },
    create: { studentId: userId },
    update: {},
  });
  return {
    shareResumeWithEmployers: row.shareResumeWithEmployers,
    showOnLeaderboard: row.showOnLeaderboard,
    allowMentorHistory: row.allowMentorHistory,
  };
}

export async function getPrivacy(
  userId: string,
  currentSessionId: string | null,
): Promise<{ settings: PrivacySettings; sessions: SessionRow[] }> {
  const [settings, sessions] = await Promise.all([
    settingsOf(userId),
    prisma.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: "desc" },
      take: 20,
      select: { id: true, ip: true, userAgent: true, lastSeenAt: true },
    }),
  ]);

  return {
    settings,
    sessions: sessions.map((session) => ({
      id: session.id,
      device: deviceOf(session.userAgent),
      ip: session.ip,
      lastActive: relativeTime(session.lastSeenAt),
      current: session.id === currentSessionId,
    })),
  };
}

export async function updatePrivacy(
  userId: string,
  input: PrivacyInput,
): Promise<PrivacySettings> {
  await prisma.studentPrivacy.upsert({
    where: { studentId: userId },
    create: { studentId: userId, ...input },
    update: input,
  });
  await recordAudit({
    action: "student.privacy.updated",
    outcome: "SUCCESS",
    actorId: userId,
    detail: Object.keys(input).join(","),
  });
  return settingsOf(userId);
}

export async function revokeSession(
  userId: string,
  sessionId: string,
): Promise<{ revoked: boolean }> {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId },
    select: { id: true },
  });
  if (!session) {
    throw new ApiError(404, "SESSION_NOT_FOUND", "That device is not signed in to your account.");
  }

  await prisma.session.delete({ where: { id: session.id } });
  await recordAudit({
    action: "student.session.revoked",
    outcome: "SUCCESS",
    actorId: userId,
    target: sessionId,
  });
  return { revoked: true };
}
