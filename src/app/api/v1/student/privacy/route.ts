import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { getAuthContext } from "@/lib/auth/session";
import { handleApiError, jsonOk, readJson } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getPrivacy, updatePrivacy } from "@/lib/student/privacy";
import { privacySchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireStudentSession();
    const context = await getAuthContext();
    return jsonOk(await getPrivacy(session.userId, context?.sessionId ?? null));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireStudentSession("write");
    const input = await readJson(request, privacySchema);
    return jsonOk(await updatePrivacy(session.userId, input));
  } catch (error) {
    return handleApiError(error);
  }
}
