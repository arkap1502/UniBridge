import "server-only";

import { getAuthContext } from "@/lib/auth/session";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { ApiError, tooManyRequests } from "@/lib/http";

export type PlatformSession = {
  userId: string;
  email: string;
};

/** Server-side guard for every platform route. The role check is never client-side. */
export async function requirePlatformSession(
  kind: "read" | "write" = "read",
): Promise<PlatformSession> {
  const context = await getAuthContext();
  if (!context) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (context.user.role !== "PLATFORM_ADMIN") {
    throw new ApiError(403, "PLATFORM_ONLY", "This area is for the platform team.");
  }
  if (context.user.status !== "ACTIVE" || context.user.emailVerifiedAt === null) {
    throw new ApiError(403, "ACCOUNT_INACTIVE", "This account cannot sign in yet.");
  }

  const config = kind === "write" ? LIMITS.collegeWrite : LIMITS.collegeRead;
  const limit = await consumeRateLimit(
    `platform:${kind}:${context.user.id}`,
    config.limit,
    config.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  return { userId: context.user.id, email: context.user.email };
}
