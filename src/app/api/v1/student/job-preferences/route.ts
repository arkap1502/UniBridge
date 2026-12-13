import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getJobPreferences, saveJobPreferences } from "@/lib/student/job-alerts";
import { jobPreferencesSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    return jsonOk(await getJobPreferences(session.userId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, jobPreferencesSchema);
    return jsonOk(
      await saveJobPreferences(session.userId, {
        domains: input.domains,
        locations: input.locations,
        workModes: input.workModes,
        employmentTypes: input.employmentTypes,
        minMatch: input.minMatch ?? null,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
