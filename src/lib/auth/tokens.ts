import "server-only";

import { prisma } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";

export type EmailTokenPurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

const TOKEN_TTL_MS = 30 * 60 * 1000;

/**
 * Issues a single-use email token. Only the hash is stored; the raw value goes
 * out through the mailer and is never logged or persisted.
 */
export async function issueEmailToken(
  userId: string,
  purpose: EmailTokenPurpose,
): Promise<string> {
  const raw = randomToken(32);
  const now = new Date();

  await prisma.$transaction([
    prisma.emailToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: now },
    }),
    prisma.emailToken.create({
      data: {
        userId,
        purpose,
        tokenHash: sha256(raw),
        expiresAt: new Date(now.getTime() + TOKEN_TTL_MS),
      },
    }),
  ]);

  return raw;
}

/** Returns the user id when the token is valid, unused and unexpired. */
export async function consumeEmailToken(
  rawToken: string,
  purpose: EmailTokenPurpose,
): Promise<string | null> {
  if (!rawToken || rawToken.length > 200) return null;

  const record = await prisma.emailToken.findFirst({
    where: {
      tokenHash: sha256(rawToken),
      purpose,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (!record) return null;

  const claimed = await prisma.emailToken.updateMany({
    where: { id: record.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return null;

  return record.userId;
}
