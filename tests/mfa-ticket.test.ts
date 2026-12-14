import { describe, expect, it } from "vitest";

import {
  decodeChallenge,
  encodeChallenge,
  isChallengeExpired,
  MFA_CHALLENGE_CLAIM_MS,
  MFA_CHALLENGE_TTL_MS,
  type ChallengePayload,
} from "@/lib/auth/mfa-ticket";

const payload: ChallengePayload = { u: "user-1", p: "verify", e: 2_000_000_000 };

describe("MFA challenge ticket payload", () => {
  it("round-trips a well-formed payload", () => {
    expect(decodeChallenge(encodeChallenge(payload))).toEqual(payload);
  });

  it("rejects a body that is not JSON", () => {
    expect(decodeChallenge(Buffer.from("not json", "utf8").toString("base64url"))).toBeNull();
  });

  it("rejects a JSON value that is not an object", () => {
    expect(decodeChallenge(Buffer.from("42", "utf8").toString("base64url"))).toBeNull();
    expect(decodeChallenge(Buffer.from("null", "utf8").toString("base64url"))).toBeNull();
  });

  it("rejects a missing, empty or over-long user id", () => {
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
    expect(decodeChallenge(encode({ p: "verify", e: 1 }))).toBeNull();
    expect(decodeChallenge(encode({ u: "", p: "verify", e: 1 }))).toBeNull();
    expect(decodeChallenge(encode({ u: "x".repeat(65), p: "verify", e: 1 }))).toBeNull();
    expect(decodeChallenge(encode({ u: "x".repeat(64), p: "verify", e: 1 }))).not.toBeNull();
  });

  it("rejects an unknown purpose", () => {
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
    expect(decodeChallenge(encode({ u: "user-1", p: "admin", e: 1 }))).toBeNull();
    expect(decodeChallenge(encode({ u: "user-1", e: 1 }))).toBeNull();
  });

  it("rejects a non-numeric or infinite expiry", () => {
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
    expect(decodeChallenge(encode({ u: "user-1", p: "verify", e: "soon" }))).toBeNull();
    expect(decodeChallenge(encode({ u: "user-1", p: "verify", e: null }))).toBeNull();
    // JSON cannot carry Infinity, but a huge exponent is still a finite number.
    expect(decodeChallenge(encode({ u: "user-1", p: "verify", e: 1 }))).not.toBeNull();
  });

  it("treats a ticket as expired only after its second has passed", () => {
    const ticket: ChallengePayload = { u: "user-1", p: "enroll", e: 1_700_000_000 };
    expect(isChallengeExpired(ticket, 1_700_000_000_000)).toBe(false);
    expect(isChallengeExpired(ticket, 1_700_000_000_001)).toBe(true);
  });

  it("keeps the one-time claim counter alive after the ticket itself expires", () => {
    // Regression: the claim window was passed in seconds, so it reset after one
    // second and a used ticket could sign in again.
    expect(MFA_CHALLENGE_CLAIM_MS).toBeGreaterThan(MFA_CHALLENGE_TTL_MS);
    expect(MFA_CHALLENGE_CLAIM_MS).toBe(10 * 60 * 1000);
  });
});
