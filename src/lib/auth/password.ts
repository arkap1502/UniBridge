import "server-only";

import { createHash } from "node:crypto";

import { hash, verify } from "@node-rs/argon2";

import { PASSWORD_RULES } from "@/lib/validation/auth";

// @node-rs/argon2 defaults to Argon2id. OWASP baseline: 19 MiB memory, 2 passes, 1 lane.
// The algorithm is not passed explicitly because the package exports a const enum,
// which cannot be referenced with isolatedModules enabled.
const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

let dummyHash: Promise<string> | null = null;

/**
 * A hash of a throwaway value, verified when no account matched so that a
 * missing account and a wrong password take the same time to answer.
 */
export function getDummyHash(): Promise<string> {
  dummyHash ??= hash("unibridge-timing-equaliser-value", ARGON2_OPTIONS);
  return dummyHash;
}

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password, ARGON2_OPTIONS);
  } catch {
    return false;
  }
}

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password12",
  "password123",
  "password1234",
  "passw0rd",
  "p@ssw0rd",
  "qwertyuiop",
  "1234567890",
  "12345678910",
  "iloveyou",
  "admin12345",
  "administrator",
  "letmein123",
  "welcome123",
  "unibridge",
  "unibridge123",
  "student123",
  "college123",
  "changeme123",
  "abcd123456",
  "1qaz2wsx3edc",
]);

export type PasswordContext = {
  email?: string;
  memberId?: string;
  fullName?: string;
};

export type PasswordCheck = { ok: true } | { ok: false; message: string };

/** Local policy check. Server-side only; never trust the client copy. */
export function checkPasswordPolicy(password: string, context: PasswordContext = {}): PasswordCheck {
  if (password.length < PASSWORD_RULES.minLength) {
    return { ok: false, message: `Use at least ${PASSWORD_RULES.minLength} characters.` };
  }
  if (password.length > 128) {
    return { ok: false, message: "Use 128 characters or fewer." };
  }
  if (/^(.)\1+$/.test(password)) {
    return { ok: false, message: "Choose a password that is not a repeated character." };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return { ok: false, message: "That password is too common. Choose another one." };
  }

  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(password),
  ).length;
  // Local development: any two kinds of character are enough, and reusing your
  // own name or ID is allowed so test accounts are quick to make.
  if (PASSWORD_RULES.relaxed) {
    if (classes < 2) {
      return {
        ok: false,
        message: "Use at least two of: upper case, lower case, numbers, symbols.",
      };
    }
    return { ok: true };
  }

  if (classes < 3 && password.length < 16) {
    return {
      ok: false,
      message: "Mix upper case, lower case, numbers or symbols, or use 16+ characters.",
    };
  }

  const lower = password.toLowerCase();
  const personal = [context.email?.split("@")[0], context.memberId, context.fullName]
    .flatMap((part) => (part ? part.toLowerCase().split(/[\s._-]+/) : []))
    .filter((part) => part.length >= 4);

  for (const part of personal) {
    if (lower.includes(part)) {
      return { ok: false, message: "Do not reuse your name, email or ID in the password." };
    }
  }

  return { ok: true };
}

/**
 * Have I Been Pwned range API (k-anonymity): only the first five characters of
 * the SHA-1 hash leave the server. Availability failures do not block sign-up.
 */
export async function isBreachedPassword(password: string): Promise<boolean> {
  // Local development skips the network round-trip; production always checks.
  if (PASSWORD_RULES.relaxed) return false;

  const digest = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  const prefix = digest.slice(0, 5);
  const suffix = digest.slice(5);

  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(2_500),
      cache: "no-store",
    });
    if (!response.ok) return false;
    const body = await response.text();
    return body.split("\n").some((line) => {
      const [hashSuffix, count] = line.trim().split(":");
      if (!hashSuffix || hashSuffix.toUpperCase() !== suffix) return false;
      return Number(count ?? "0") > 0;
    });
  } catch {
    console.warn("[auth] breached-password check unavailable; continuing without it");
    return false;
  }
}
