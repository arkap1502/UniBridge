import "server-only";

import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { sendEventEmail } from "@/lib/mailer";

type NotifyInput = {
  userId: string;
  kind: string;
  title: string;
  body?: string | null;
  link?: string | null;
  /** Email is best-effort; the in-app row is always written first. */
  email?: boolean;
};

/**
 * Creates the in-app notification, then tries to email the same message.
 * A mail failure never rolls back the action or hides the in-app row.
 */
export async function notifyUser(input: NotifyInput): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body ?? null,
      link: input.link ?? null,
    },
  });

  if (input.email === false || !input.link) return;

  try {
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { email: true, deletedAt: true, student: { select: { fullName: true } } },
    });
    if (!user || user.deletedAt) return;

    const url = new URL(input.link, env.appUrl).toString();
    await sendEventEmail(
      user.email,
      user.student?.fullName ?? "there",
      input.title,
      input.body ?? input.title,
      url,
    );
  } catch (error) {
    console.error("[notify] email failed", error);
  }
}
