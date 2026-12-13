import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { deleteAnnouncement, updateAnnouncement } from "@/lib/college/announcements";
import { announcementUpdateSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", ACADEMIC_ROLES);
    const { id } = await params;
    const input = await readJson(request, announcementUpdateSchema);
    return jsonOk(await updateAnnouncement(session.collegeId, session.userId, id, input));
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
    const session = await requireCollegeSession("write", ACADEMIC_ROLES);
    const { id } = await params;
    return jsonOk(await deleteAnnouncement(session.collegeId, session.userId, id));
  } catch (error) {
    return handleApiError(error);
  }
}
