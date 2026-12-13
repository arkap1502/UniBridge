import "server-only";

import { getAuthContext } from "@/lib/auth/session";
import { ApiError } from "@/lib/http";
import { readMfaChallenge, type MfaPurpose } from "@/lib/auth/mfa";

export type MfaActor = {
  userId: string;
  /** True when the caller proves the password with a short-lived ticket. */
  viaChallenge: boolean;
  purpose: MfaPurpose | null;
};

/**
 * MFA setup runs in two places: from an account's security page (session) and
 * during a forced enrolment at sign-in (challenge ticket, no session yet).
 */
export async function resolveMfaActor(token?: string): Promise<MfaActor> {
  if (token) {
    const challenge = readMfaChallenge(token);
    return { userId: challenge.u, viaChallenge: true, purpose: challenge.p };
  }

  const context = await getAuthContext();
  if (!context) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  return { userId: context.user.id, viaChallenge: false, purpose: null };
}
