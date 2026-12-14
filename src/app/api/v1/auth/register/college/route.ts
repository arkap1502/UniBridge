import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { assertRegistrationOpen } from "@/lib/admin/settings";
import { registerCollege } from "@/lib/auth/register";
import { clientIp, handleApiError, jsonOk, readJson } from "@/lib/http";
import { collegeRegisterSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    await assertRegistrationOpen("COLLEGE");
    const input = await readJson(request, collegeRegisterSchema);
    const result = await registerCollege(input, clientIp(request));
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
