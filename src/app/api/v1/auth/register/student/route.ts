import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { assertRegistrationOpen } from "@/lib/admin/settings";
import { registerStudent } from "@/lib/auth/register";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { studentRegisterSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    await assertRegistrationOpen("STUDENT");
    const input = await readJson(request, studentRegisterSchema);
    const result = await registerStudent(input, clientIp(request));
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
