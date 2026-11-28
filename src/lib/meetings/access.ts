import "server-only";

import { getAuthContext } from "@/lib/auth/session";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { ApiError, tooManyRequests } from "@/lib/http";

export type MeetingSession = {
  userId: string;
  collegeId: string;
  displayName: string;
  role: string;
  isStaff: boolean;
};

export type MeetingLimit = "poll" | "write";

const LIMIT_CONFIG = {
  poll: LIMITS.meetingPoll,
  write: LIMITS.meetingWrite,
} as const;

/**
 * Meetings are open to any active account at an approved college. Identity
 * always comes from the session, so a caller cannot join as somebody else.
 */
export async function requireMeetingSession(
  kind: MeetingLimit = "poll",
): Promise<MeetingSession> {
  const context = await getAuthContext();
  if (!context) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to join a meeting.");
  }
  if (!context.college) {
    throw new ApiError(403, "COLLEGE_ONLY", "Join a college to use meetings.");
  }
  if (context.restrictedReason === "COLLEGE_APPROVAL") {
    throw new ApiError(403, "COLLEGE_NOT_APPROVED", "Your college is still being verified.");
  }

  const config = LIMIT_CONFIG[kind];
  const limit = await consumeRateLimit(
    `meeting:${kind}:${context.user.id}`,
    config.limit,
    config.windowMs,
  );
  if (!limit.allowed) throw tooManyRequests(limit.retryAfterSeconds);

  return {
    userId: context.user.id,
    collegeId: context.college.id,
    displayName:
      context.staff?.fullName ??
      context.student?.fullName ??
      (context.user.email.split("@")[0] || "Guest"),
    role: context.user.role,
    isStaff: Boolean(context.staff),
  };
}
