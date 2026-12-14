import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { handleApiError, jsonOk, readJson, tooManyRequests } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { inviteAdministrator, listAdministrators } from "@/lib/admin/administrators";
import { adminInviteSchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAdmin("read");
    return jsonOk(await listAdministrators(session));
  } catch (error) {
    return handleApiError(error);
  }
}

/** Invites an administrator. No account or password is created here. */
export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireAdmin("write");
    const limit = await consumeRateLimit(
      `admin-invite:${session.userId}`,
      LIMITS.adminInvite.limit,
      LIMITS.adminInvite.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);
    const input = await readJson(request, adminInviteSchema);
    return jsonOk(await inviteAdministrator(session, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
