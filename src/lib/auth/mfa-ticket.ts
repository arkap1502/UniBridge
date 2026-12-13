/**
 * Pure encode/decode half of the one-time MFA challenge ticket.
 *
 * Signing, expiry and error mapping live in `mfa.ts`; keeping the payload shape
 * here means the rejection of a malformed or over-long payload can be unit
 * tested without a server, a database or `SESSION_SECRET`.
 */
export type MfaPurpose = "verify" | "enroll";

export type ChallengePayload = { u: string; p: MfaPurpose; e: number };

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
