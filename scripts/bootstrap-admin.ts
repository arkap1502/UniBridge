/**
 * One-time Platform Super Admin provisioning.
 *
 * Run it during deployment, from a trusted machine:
 *
 *   ADMIN_BOOTSTRAP_TOKEN="<48+ random chars>" \
 *   npm run admin:bootstrap -- --email ops@unibridge.example.edu --name "Ops Lead" \
 *   --token "<same value>"
 *
 * Rules enforced here:
 *  - explicit environment authorization; the CLI token must match it;
 *  - no default password: the account gets a random unreachable hash and the
 *    operator receives a single-use link to choose a real password;
 *  - refuses to run once any super admin or a completed marker exists;
 *  - writes an audit row and prints nothing secret.
 *
 * The new account still has to enrol a second factor at first sign-in.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

const ARGON2_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;

const BOOTSTRAP_MARKER = "admin.bootstrap.completed";

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return null;
  const value = process.argv[index + 1];
  return value && !value.startsWith("--") ? value : null;
}

function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function fail(message: string): never {
  console.error(`[bootstrap] ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const expected = process.env.ADMIN_BOOTSTRAP_TOKEN ?? "";
  if (expected.length < 32) {
    fail("ADMIN_BOOTSTRAP_TOKEN must be set to at least 32 random characters.");
  }

  const supplied = arg("token") ?? "";
  if (!sameSecret(supplied, expected)) {
    fail("The --token value does not match ADMIN_BOOTSTRAP_TOKEN.");
  }

  const email = (arg("email") ?? "").trim().toLowerCase();
  const name = (arg("name") ?? "Platform administrator").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
    fail("Pass a valid --email address.");
  }

  const existingAdmin = await prisma.user.findFirst({
    where: { role: "PLATFORM_ADMIN" },
    select: { id: true },
  });
  if (existingAdmin) {
    fail("A super admin already exists. Use an invitation from that account instead.");
  }

  const marker = await prisma.platformSetting.findUnique({
    where: { key: BOOTSTRAP_MARKER },
    select: { key: true },
  });
  if (marker) {
    fail("Bootstrap has already run on this database. Use an invitation instead.");
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });
  if (existingUser) {
    fail("An account with that email already exists. Choose a different address.");
  }

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const minutes = Number(arg("expires-minutes") ?? "60");
  const ttlMinutes = Number.isFinite(minutes) && minutes >= 5 && minutes <= 24 * 60 ? minutes : 60;

  // A random value nobody knows: the account cannot be signed into until the
  // operator sets a password through the one-time link.
  const passwordHash = await hash(randomBytes(32).toString("base64url"), ARGON2_OPTIONS);
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken, "utf8").digest("hex");
  const now = new Date();

  await prisma.$transaction([
    prisma.user.create({
      data: {
        email,
        passwordHash,
        role: "PLATFORM_ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: now,
      },
    }),
    prisma.emailToken.create({
      data: {
        userId: (
          await prisma.user.findUnique({
            where: { email },
            select: { id: true },
          })
        )?.id as string,
        purpose: "RESET_PASSWORD",
        tokenHash,
        expiresAt: new Date(now.getTime() + ttlMinutes * 60_000),
      },
    }),
    prisma.platformSetting.create({
      data: {
        key: BOOTSTRAP_MARKER,
        value: `${now.toISOString()} ${email}`,
        updatedBy: null,
      },
    }),
    prisma.auditLog.create({
      data: {
        action: "admin.bootstrap.completed",
        outcome: "SUCCESS",
        target: email,
        detail: `${name} provisioned by the deployment bootstrap`,
      },
    }),
  ]);

  console.log(
    [
      "",
      "Platform super admin provisioned.",
      "---------------------------------",
      `Email      : ${email}`,
      `Name       : ${name}`,
      `Password   : none yet — choose one from the link below`,
      `Set up link: ${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`,
      `Expires    : ${ttlMinutes} minutes (single use)`,
      "",
      "Next: set the password, sign in at /admin/login, then add two-step sign-in.",
      "This bootstrap will refuse to run again on this database.",
      "",
    ].join("\n"),
  );
}

main()
  .catch((error) => {
    console.error("[bootstrap] failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
