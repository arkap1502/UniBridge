import "server-only";

import { prisma } from "@/lib/db";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Fixed-window counters stored in the database so limits survive restarts and
 * work across processes. Every attempt is counted, including successful ones.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const row = await tx.rateLimit.findUnique({ where: { key } });

    if (!row || now.getTime() - row.windowStart.getTime() >= windowMs) {
      await tx.rateLimit.upsert({
        where: { key },
        create: { key, windowStart: now, count: 1 },
        update: { windowStart: now, count: 1 },
      });
      return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
    }

    const next = row.count + 1;
    await tx.rateLimit.update({ where: { key }, data: { count: next } });
    const resetAt = row.windowStart.getTime() + windowMs;

    return {
      allowed: next <= limit,
      remaining: Math.max(0, limit - next),
      retryAfterSeconds: next <= limit ? 0 : Math.ceil((resetAt - now.getTime()) / 1000),
    };
  });
}

export const LIMITS = {
  loginPerIp: { limit: 10, windowMs: 15 * 60 * 1000 },
  loginPerOrganisation: { limit: 20, windowMs: 15 * 60 * 1000 },
  registerPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  forgotPerIp: { limit: 5, windowMs: 60 * 60 * 1000 },
  resetPerIp: { limit: 10, windowMs: 60 * 60 * 1000 },
  verifyPerIp: { limit: 20, windowMs: 60 * 60 * 1000 },
  lookupPerIp: { limit: 20, windowMs: 60 * 60 * 1000 },
} as const;
