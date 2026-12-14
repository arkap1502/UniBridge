import "server-only";

import { prisma } from "@/lib/db";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

type CounterRow = { count: number; window_start: Date };

let lastPrune = 0;

/** Removes stale counters so forged keys or heavy traffic cannot grow the table. */
function pruneOldCounters(): void {
  const now = Date.now();
  if (now - lastPrune < 10 * 60 * 1000) return;
  lastPrune = now;
  void prisma.rateLimit
    .deleteMany({ where: { windowStart: { lt: new Date(now - 24 * 60 * 60 * 1000) } } })
    .catch((error: unknown) => console.error("[rate-limit] prune failed", error));
}

/**
 * Fixed-window counters in the database.
 *
 * The increment is a single atomic upsert, so concurrent requests cannot lose
 * an update and slip past the limit (the previous read-then-write could).
 * Every attempt is counted, including successful ones.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const seconds = Math.max(1, Math.ceil(windowMs / 1000));

  const rows = await prisma.$queryRaw<CounterRow[]>`
    INSERT INTO rate_limits (key, window_start, count, updated_at)
    VALUES (${key}, now(), 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.window_start <= now() - (${seconds}::int * interval '1 second')
        THEN 1
        ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN rate_limits.window_start <= now() - (${seconds}::int * interval '1 second')
        THEN now()
        ELSE rate_limits.window_start
      END,
      updated_at = now()
    RETURNING count, window_start
  `;

  pruneOldCounters();

  const row = rows[0];
  if (!row) return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };

  const count = Number(row.count);
  const allowed = count <= limit;
  const resetAt = new Date(row.window_start).getTime() + windowMs;

  return {
    allowed,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
  };
}

export const LIMITS = {
  loginPerIp: { limit: 10, windowMs: 15 * 60 * 1000 },
  loginPerOrganisation: { limit: 20, windowMs: 15 * 60 * 1000 },
  registerPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  forgotPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  resetPerIp: { limit: 10, windowMs: 60 * 60 * 1000 },
  verifyPerIp: { limit: 20, windowMs: 60 * 60 * 1000 },
  resendVerifyPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  resendVerifyPerAddress: { limit: 3, windowMs: 60 * 60 * 1000 },
  lookupPerIp: { limit: 20, windowMs: 60 * 60 * 1000 },
  /** Second factor: a wrong code must not be guessable at speed. */
  mfaPerIp: { limit: 20, windowMs: 5 * 60 * 1000 },
  mfaPerUser: { limit: 10, windowMs: 5 * 60 * 1000 },
  passwordChangePerUser: { limit: 5, windowMs: 60 * 60 * 1000 },
  /** Operator alert mail: at most six per event type per hour. */
  securityAlert: { limit: 6, windowMs: 60 * 60 * 1000 },
  /** Student API: cheap reads, writes and the heavier search/match endpoints. */
  studentRead: { limit: 120, windowMs: 60 * 1000 },
  studentWrite: { limit: 40, windowMs: 60 * 1000 },
  studentSearch: { limit: 30, windowMs: 60 * 1000 },
  applyPerStudent: { limit: 10, windowMs: 60 * 60 * 1000 },
  /** College API: dashboards, roster search and staff actions. */
  collegeRead: { limit: 120, windowMs: 60 * 1000 },
  collegeWrite: { limit: 40, windowMs: 60 * 1000 },
  collegeSearch: { limit: 30, windowMs: 60 * 1000 },
  staffInvite: { limit: 10, windowMs: 60 * 60 * 1000 },
  /** Admin portal: reads, writes, sign-in attempts and invitations. */
  adminRead: { limit: 200, windowMs: 60 * 1000 },
  adminWrite: { limit: 60, windowMs: 60 * 1000 },
  adminLoginPerEmail: { limit: 10, windowMs: 15 * 60 * 1000 },
  adminInvite: { limit: 20, windowMs: 60 * 60 * 1000 },
  adminInviteAccept: { limit: 10, windowMs: 60 * 60 * 1000 },
  /** Step-up: a wrong code must not be guessable at speed. */
  adminStepUp: { limit: 8, windowMs: 10 * 60 * 1000 },
  /** Meetings: the room polls for peers and signalling about once a second. */
  meetingPoll: { limit: 300, windowMs: 60 * 1000 },
  meetingWrite: { limit: 120, windowMs: 60 * 1000 },
} as const;
