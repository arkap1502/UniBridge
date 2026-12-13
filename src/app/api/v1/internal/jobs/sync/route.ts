import type { NextRequest } from "next/server";

import { prisma } from "@/lib/db";
import { handleApiError, jsonOk } from "@/lib/http";
import { assertCron, auditCronRun } from "@/lib/jobs/cron";
import { feedStatus, syncExternalJobs, type SyncResult } from "@/lib/jobs/external";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Imports roles from the licensed feed for every active college.
 * Pass ?collegeId=… to limit the run to one college.
 */
export async function POST(request: NextRequest) {
  try {
    assertCron(request);
    const status = feedStatus();
    if (!status.configured) {
      return jsonOk({ configured: false, provider: status.provider, reason: status.reason, runs: [] });
    }

    const requested = request.nextUrl.searchParams.get("collegeId");
    const colleges = await prisma.college.findMany({
      where: requested ? { id: requested } : { status: "ACTIVE" },
      select: { id: true },
      take: 100,
    });

    const runs: (SyncResult & { collegeId: string })[] = [];
    for (const college of colleges) {
      const result = await syncExternalJobs(college.id, null);
      runs.push({ ...result, collegeId: college.id });
    }

    await auditCronRun(
      "jobs.external_sync_run",
      `${runs.length} colleges, ${runs.reduce((sum, run) => sum + run.imported, 0)} roles imported`,
    );
    return jsonOk({ configured: true, provider: status.provider, runs });
  } catch (error) {
    return handleApiError(error);
  }
}
