import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireMeetingSession } from "@/lib/meetings/access";
import { createMeeting, listMeetings } from "@/lib/meetings/room";
import { meetingCreateSchema } from "@/lib/validation/meetings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireMeetingSession("poll");
    return jsonOk({ meetings: await listMeetings(session) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireMeetingSession("write");
    const input = await readJson(request, meetingCreateSchema);
    return jsonOk(await createMeeting(session, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
