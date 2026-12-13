import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { login } from "@/lib/auth/login";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { loginSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, loginSchema);

    const outcome = await login(input, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });

    if (outcome.mfaRequired) {
      return jsonOk({
        redirectTo: null,
        mfaRequired: true,
        purpose: outcome.purpose,
        challengeToken: outcome.challengeToken,
        expiresIn: outcome.expiresIn,
      });
    }

    return jsonOk({ redirectTo: "/dashboard", mfaRequired: false });
  } catch (error) {
    return handleApiError(error);
  }
}
