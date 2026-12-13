import "server-only";

import type { NextRequest } from "next/server";

import { env } from "@/lib/env";
import { ApiError } from "@/lib/http";
import { recordAudit } from "@/lib/auth/audit";
import { safeEqual } from "@/lib/crypto";

/**
 * Guards the scheduled runners. A request must carry the shared secret, and
 * the endpoint stays closed until CRON_SECRET is set.
 */
export function assertCron(request: NextRequest): void {
  const provided =
    request.headers.get("x-cron-secret") ??
    request.nextUrl.searchParams.get("secret") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    null;

  if (!env.cronSecret) {
    throw new ApiError(503, "CRON_NOT_CONFIGURED", "Set CRON_SECRET to enable the scheduled runners.");
  }
  if (!provided || !safeEqual(provided, env.cronSecret)) {
    throw new ApiError(401, "UNAUTHORISED", "A valid cron secret is required.");
  }
}

export async function auditCronRun(action: string, detail: string): Promise<void> {
  await recordAudit({ action, outcome: "SUCCESS", detail });
}
