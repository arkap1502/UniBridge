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

    await login(input, {
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent"),
    });

    return jsonOk({ redirectTo: "/dashboard" });
  } catch (error) {
    return handleApiError(error);
  }
}
