import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { buildCapabilityProfile } from "@/lib/career/capability";
import { updateMilestone } from "@/lib/career/roadmap";
import { milestoneUpdateSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const { id } = await params;
    const input = await readJson(request, milestoneUpdateSchema);
    const profile = await buildCapabilityProfile(session.userId, session.collegeId);
    return jsonOk(await updateMilestone(profile, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
