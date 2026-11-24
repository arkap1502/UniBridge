import type { NextRequest } from "next/server";

import { prisma } from "@/lib/db";
import { clientIp, handleApiError, jsonOk, readQuery, tooManyRequests } from "@/lib/http";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { organisationLookupSchema } from "@/lib/validation/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Optional helper that shows the college name for a code. Rate limited, and an
 * unknown code answers with the same shape (null) as a known one.
 */
export async function GET(request: NextRequest) {
  try {
    const limit = await consumeRateLimit(
      `lookup:ip:${clientIp(request)}`,
      LIMITS.lookupPerIp.limit,
      LIMITS.lookupPerIp.windowMs,
    );
    if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

    const { code } = readQuery(request, organisationLookupSchema);
    if (code.length !== 10) return jsonOk({ name: null });

    const college = await prisma.college.findFirst({
      where: { code, status: "ACTIVE" },
      select: { name: true },
    });

    return jsonOk({ name: college?.name ?? null });
  } catch (error) {
    return handleApiError(error);
  }
}
