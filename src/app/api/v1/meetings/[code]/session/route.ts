import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireMeetingSession } from "@/lib/meetings/access";
import { pollRoom } from "@/lib/meetings/room";
import { pollQuerySchema } from "@/lib/validation/meetings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const session = await requireMeetingSession("poll");
    const { code } = await params;
    const { since } = readQuery(request, pollQuerySchema);
    return jsonOk(await pollRoom(code, session, since ?? 0));
  } catch (error) {
    return handleApiError(error);
  }
}
