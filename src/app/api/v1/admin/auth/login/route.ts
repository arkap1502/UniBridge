import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { adminLogin } from "@/lib/admin/login";
import { adminLoginSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, adminLoginSchema);
    const outcome = await adminLogin(input, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });

    if (outcome.mfaRequired) {
      return jsonOk({
        signedIn: false,
        mfaRequired: true,
        purpose: outcome.purpose,
        challengeToken: outcome.challengeToken,
        expiresIn: outcome.expiresIn,
      });
    }

    return jsonOk({
      signedIn: true,
      mfaRequired: false,
      role: outcome.role,
      redirectTo: "/admin",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
