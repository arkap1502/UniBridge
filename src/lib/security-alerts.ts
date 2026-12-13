import "server-only";

import { env } from "@/lib/env";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { sendSecurityAlertEmail } from "@/lib/mailer";

/**
 * High-signal security events go to the operator instead of being buried in the
 * request log. Delivery is best effort: an alert failure must never break the
 * request that triggered it, and the same event is capped per hour so a burst
 * cannot turn into a mail flood.
 *
 * Never pass passwords, tokens or file contents in `detail`.
 */
export async function securityAlert(event: string, detail: string): Promise<void> {
  try {
    console.warn(`[SECURITY ALERT] ${event}: ${detail}`);
    if (!env.securityAlertEmail) return;

    const limit = await consumeRateLimit(
      `alert:${event}`,
      LIMITS.securityAlert.limit,
      LIMITS.securityAlert.windowMs,
    );
    if (!limit.allowed) return;

    await sendSecurityAlertEmail(env.securityAlertEmail, event, detail);
  } catch (error) {
    console.error("[security-alert] could not deliver alert", { event, error });
  }
}
