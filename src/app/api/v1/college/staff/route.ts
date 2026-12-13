import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { ADMIN_ROLES, requireCollegeSession } from "@/lib/college/access";
import { inviteStaff, listCollegeStaff } from "@/lib/college/staff";
import { staffInviteSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireCollegeSession("read", ADMIN_ROLES);
    return jsonOk(await listCollegeStaff(session.collegeId));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", ADMIN_ROLES);
    const limit = await consumeRateLimit(
      `college:invite:${session.collegeId}`,
      LIMITS.staffInvite.limit,
      LIMITS.staffInvite.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    const input = await readJson(request, staffInviteSchema);
    return jsonOk(await inviteStaff(session.collegeId, session.userId, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
