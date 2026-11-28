import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { deleteLibraryResource, updateLibraryResource } from "@/lib/college/library-desk";
import { resourceUpdateSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);
    const { id } = await params;
    const input = await readJson(request, resourceUpdateSchema);
    return jsonOk(await updateLibraryResource(session.collegeId, session.userId, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);
    const { id } = await params;
    return jsonOk(await deleteLibraryResource(session.collegeId, session.userId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
