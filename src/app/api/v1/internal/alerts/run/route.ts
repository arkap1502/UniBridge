import type { NextRequest } from "next/server";

import { handleApiError, jsonOk } from "@/lib/http";
import { assertCron, auditCronRun } from "@/lib/jobs/cron";
import { runJobAlerts } from "@/lib/jobs/alerts-runner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Scheduler entry point for job alerts. Call it from cron, for example:
 *   curl -X POST -H "x-cron-secret: $CRON_SECRET" https://app.example/api/v1/internal/alerts/run
 */
export async function POST(request: NextRequest) {
  try {
    assertCron(request);
    const result = await runJobAlerts();
    await auditCronRun("jobs.alerts_run", JSON.stringify(result));
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
