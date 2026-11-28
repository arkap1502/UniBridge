import type { NextRequest } from "next/server";

import { handleApiError, jsonOk } from "@/lib/http";
import { requireMeetingSession } from "@/lib/meetings/access";
import { getRoom } from "@/lib/meetings/room";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const session = await requireMeetingSession("poll");
    const { code } = await params;
    return jsonOk(await getRoom(code, session));
  } catch (error) {
    return handleApiError(error);
  }
}
