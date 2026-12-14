import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { completeAdminMfa } from "@/lib/admin/login";
import { adminMfaSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Second step of admin sign-in: authenticator code or a recovery code. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, adminMfaSchema);
    const outcome = await completeAdminMfa(input, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk({ signedIn: true, role: outcome.role, redirectTo: "/admin" });
  } catch (error) {
    return handleApiError(error);
  }
}
