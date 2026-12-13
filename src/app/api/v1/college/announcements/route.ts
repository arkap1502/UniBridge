import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { ACADEMIC_ROLES, requireCollegeSession } from "@/lib/college/access";
import { createAnnouncement, listAnnouncements } from "@/lib/college/announcements";
import { announcementSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession();
    return jsonOk(await listAnnouncements(session.collegeId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", ACADEMIC_ROLES);
    const input = await readJson(request, announcementSchema);
    return jsonOk(
      await createAnnouncement(
        session.collegeId,
        session.userId,
        { title: input.title, body: input.body },
        input.publish ?? false,
      ),
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
