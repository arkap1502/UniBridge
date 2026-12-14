/**
 * Pure encode/decode half of the one-time MFA challenge ticket.
 *
 * Signing, expiry and error mapping live in `mfa.ts`; keeping the payload shape
 * here means the rejection of a malformed or over-long payload can be unit
 * tested without a server, a database or `SESSION_SECRET`.
 */
export type MfaPurpose = "verify" | "enroll";

export type ChallengePayload = { u: string; p: MfaPurpose; e: number };

/** Ticket lifetime, and the claim counter lifetime, both in milliseconds. */
export const MFA_CHALLENGE_TTL_SECONDS = 5 * 60;
export const MFA_CHALLENGE_TTL_MS = MFA_CHALLENGE_TTL_SECONDS * 1000;
/**
 * The claim counter must outlive the ticket, or it resets while the ticket can
 * still pass its expiry check and the replay window re-opens.
 */
export const MFA_CHALLENGE_CLAIM_MS = MFA_CHALLENGE_TTL_MS * 2;

const MAX_USER_ID = 64;

export function encodeChallenge(payload: ChallengePayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

/** Returns the payload, or null when the body is not a well-formed ticket. */
export function decodeChallenge(body: string): ChallengePayload | null {
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (payload === null || typeof payload !== "object") return null;

  const { u, p, e } = payload as Partial<ChallengePayload>;
  if (typeof u !== "string" || u.length < 1 || u.length > MAX_USER_ID) return null;
  if (p !== "verify" && p !== "enroll") return null;
  if (typeof e !== "number" || !Number.isFinite(e)) return null;
  return { u, p, e };
}

export function isChallengeExpired(payload: ChallengePayload, nowMs: number): boolean {
  return payload.e * 1000 < nowMs;
}
