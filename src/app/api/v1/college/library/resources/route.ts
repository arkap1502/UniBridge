import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson, readQuery } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { createLibraryResource, listLibraryResources } from "@/lib/college/library-desk";
import { resourceQuerySchema, resourceSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireCollegeSession("read", LIBRARY_ROLES);
    const filters = readQuery(request, resourceQuerySchema);
    return jsonOk({ resources: await listLibraryResources(session.collegeId, filters) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);
    const input = await readJson(request, resourceSchema);
    return jsonOk(
      await createLibraryResource(session.collegeId, session.userId, input),
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
