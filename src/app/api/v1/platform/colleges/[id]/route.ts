import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requirePlatformSession } from "@/lib/platform/access";
import { reviewCollege } from "@/lib/platform/colleges";
import { platformDecisionSchema } from "@/lib/validation/platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await assertCsrf(request);
    const session = await requirePlatformSession("write");
    const { id } = await params;
    const input = await readJson(request, platformDecisionSchema);
    return jsonOk(await reviewCollege(session.userId, id, input));
  } catch (error) {
    return handleApiError(error);
  }
}
