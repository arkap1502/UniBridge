import "server-only";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { mailStatus } from "@/lib/mailer";

export type HealthItem = {
  key: string;
  label: string;
  status: "ok" | "warn" | "down";
  value: string;
  hint: string;
};

export type SystemHealth = {
  checkedAt: string;
  items: HealthItem[];
  figures: { users: number; colleges: number; sessions: number; auditRows: number; openInvites: number };
};

/**
 * Live checks only: a timed database round trip and real row counts. Nothing is
 * cached and nothing is invented, so the page is safe to read during an incident.
 */
export async function getSystemHealth(): Promise<SystemHealth> {
  const startedAt = Date.now();
  let databaseOk = true;
  let databaseMs = 0;

  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseMs = Date.now() - startedAt;
  } catch (error) {
    databaseOk = false;
    console.error("[health] database check failed", error);
  }

  if (!databaseOk) {
    return {
      checkedAt: new Date().toISOString(),
      items: [
        {
          key: "database",
          label: "Database",
          status: "down",
          value: "Unreachable",
          hint: "The app cannot read or write data.",
        },
      ],
      figures: { users: 0, colleges: 0, sessions: 0, auditRows: 0, openInvites: 0 },
    };
  }

  const [users, colleges, sessions, auditRows, openInvites, lastAudit] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.college.count(),
    prisma.session.count({ where: { expiresAt: { gt: new Date() } } }),
    prisma.auditLog.count(),
    prisma.adminInvite.count({
      where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    }),
    prisma.auditLog.findFirst({ orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);

  const minutesSinceAudit = lastAudit
    ? Math.round((Date.now() - lastAudit.createdAt.getTime()) / 60_000)
    : null;

  return {
    checkedAt: new Date().toISOString(),
    items: [
      {
        key: "database",
        label: "Database",
        status: databaseMs < 250 ? "ok" : databaseMs < 1000 ? "warn" : "down",
        value: `${databaseMs} ms`,
        hint: "Round trip for a simple query.",
      },
      {
        key: "mail",
        label: "Email delivery",
        status: mailStatus().configured ? "ok" : "down",
        value: mailStatus().configured ? mailStatus().transport : "Not configured",
        hint: mailStatus().configured
          ? `Sender ${env.mailFrom}. Links use ${env.appUrl}.`
          : (mailStatus().reason ?? "Email cannot be sent."),
      },
      {
        key: "alerts",
        label: "Security alerts",
        status: env.securityAlertEmail ? "ok" : "warn",
        value: env.securityAlertEmail ? "Configured" : "Server log only",
        hint: env.securityAlertEmail
          ? "High-risk events are mailed to the operations mailbox."
          : "Set SECURITY_ALERT_EMAIL to receive alerts by email.",
      },
      {
        key: "cron",
        label: "Scheduled runners",
        status: env.cronSecret ? "ok" : "warn",
        value: env.cronSecret ? "Protected" : "Closed",
        hint: env.cronSecret
          ? "Job sync and alert runners accept the cron secret."
          : "Set CRON_SECRET to enable the scheduled endpoints.",
      },
      {
        key: "mfa",
        label: "Admin second factor",
        status: "ok",
        value: env.mfaEnforced ? "Enforced" : "Super admin only",
        hint: "A super admin must always hold an authenticator; college admins follow MFA_ENFORCED.",
      },
      {
        key: "audit",
        label: "Audit trail",
        status: minutesSinceAudit === null ? "warn" : "ok",
        value:
          minutesSinceAudit === null
            ? "No entries"
            : minutesSinceAudit < 60
              ? `${minutesSinceAudit} min ago`
              : `${Math.round(minutesSinceAudit / 60)} h ago`,
        hint: "Append-only: updates and deletes are blocked in the database.",
      },
    ],
    figures: { users, colleges, sessions, auditRows, openInvites },
  };
}
