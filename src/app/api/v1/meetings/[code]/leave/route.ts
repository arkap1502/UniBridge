import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk } from "@/lib/http";
import { requireMeetingSession } from "@/lib/meetings/access";
import { leaveRoom } from "@/lib/meetings/room";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requireMeetingSession("write");
    const { code } = await params;
    return jsonOk(await leaveRoom(code, session));
  } catch (error) {
    return handleApiError(error);
  }
}
