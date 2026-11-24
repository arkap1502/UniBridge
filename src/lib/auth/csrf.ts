import "server-only";

import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

import { ApiError, assertSameOrigin } from "@/lib/http";
import { hmac, randomToken, safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";

const CSRF_COOKIE = env.isProd ? "__Host-ub.csrf" : "ub.csrf";
const CSRF_TTL_SECONDS = 12 * 60 * 60;

function sign(nonce: string): string {
  return hmac(env.sessionSecret, `csrf:${nonce}`);
}

/**
 * Double-submit CSRF token: a random nonce lives in a readable cookie and the
 * browser must echo HMAC(nonce) in X-CSRF-Token. A cross-site attacker can
 * neither read the cookie nor set it (SameSite + __Host- prefix in production).
 */
export async function issueCsrfToken(): Promise<string> {
  const store = await cookies();
  const existing = store.get(CSRF_COOKIE)?.value;
  const nonce = existing && existing.length >= 32 ? existing : randomToken(32);

  store.set(CSRF_COOKIE, nonce, {
    httpOnly: false,
    secure: env.isProd,
    sameSite: "strict",
    path: "/",
    maxAge: CSRF_TTL_SECONDS,
  });

  return sign(nonce);
}

export async function assertCsrf(request: NextRequest): Promise<void> {
  assertSameOrigin(request);

  const store = await cookies();
  const nonce = store.get(CSRF_COOKIE)?.value;
  const provided = request.headers.get("x-csrf-token");

  if (!nonce || !provided || !safeEqual(sign(nonce), provided)) {
    throw new ApiError(403, "CSRF_INVALID", "Your session check expired. Reload the page and try again.");
  }
}
