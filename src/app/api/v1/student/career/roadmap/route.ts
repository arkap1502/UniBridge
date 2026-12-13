import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { buildCapabilityProfile } from "@/lib/career/capability";
import { generateRoadmap, getActiveRoadmap } from "@/lib/career/roadmap";
import { roadmapGenerateSchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    const profile = await buildCapabilityProfile(session.userId, session.collegeId);
    return jsonOk(await getActiveRoadmap(profile));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Creates a new roadmap version for the chosen role. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, roadmapGenerateSchema);
    const profile = await buildCapabilityProfile(session.userId, session.collegeId);
    return jsonOk(await generateRoadmap(profile, input.roleSlug), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
