import "server-only";

import { prisma } from "@/lib/db";

type AuditInput = {
  action: string;
  outcome: "SUCCESS" | "FAILURE";
  actorId?: string | null;
  target?: string | null;
  /** College scope, so a college admin reads only their own trail. */
  collegeId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  detail?: string | null;
};

/**
 * Security log. Never throws: a logging failure must not break the request,
 * and it never stores passwords, tokens or full personal data.
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: input.action,
        outcome: input.outcome,
        actorId: input.actorId ?? null,
        target: input.target?.slice(0, 200) ?? null,
        collegeId: input.collegeId ?? null,
        ip: input.ip?.slice(0, 64) ?? null,
        userAgent: input.userAgent?.slice(0, 255) ?? null,
        detail: input.detail?.slice(0, 500) ?? null,
      },
    });
  } catch (error) {
    console.error("[audit] could not record entry", { action: input.action, error });
  }
}
