import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireMeetingSession } from "@/lib/meetings/access";
import { sendSignal } from "@/lib/meetings/room";
import { signalSchema } from "@/lib/validation/meetings";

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
    const input = await readJson(request, signalSchema);
    return jsonOk(await sendSignal(code, session, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
