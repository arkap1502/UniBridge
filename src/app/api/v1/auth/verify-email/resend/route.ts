import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { resendVerification } from "@/lib/auth/verify";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { resendVerificationSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const { email } = await readJson(request, resendVerificationSchema);
    const result = await resendVerification(email, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
