import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { platformLogin } from "@/lib/platform/login";
import { platformLoginSchema } from "@/lib/validation/platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const input = await readJson(request, platformLoginSchema);
    const outcome = await platformLogin(input, {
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
    return jsonOk({ signedIn: true, mfaRequired: false });
  } catch (error) {
    return handleApiError(error);
  }
}
