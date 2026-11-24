import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { requestPasswordReset } from "@/lib/auth/recovery";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { forgotPasswordSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const { email } = await readJson(request, forgotPasswordSchema);
    const result = await requestPasswordReset(email, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
