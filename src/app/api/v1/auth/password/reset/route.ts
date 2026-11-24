import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { resetPassword } from "@/lib/auth/recovery";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { resetPasswordSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const { token, password } = await readJson(request, resetPasswordSchema);
    await resetPassword(token, password, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });
    return jsonOk({ redirectTo: "/login?notice=reset" });
  } catch (error) {
    return handleApiError(error);
  }
}
