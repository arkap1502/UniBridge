import "server-only";

import { env } from "@/lib/env";

type Mail = { to: string; subject: string; text: string };

/**
 * Transactional email goes through this single seam. The development transport
 * prints to the server log; plug a provider (Resend, SES, ...) in here later.
 */
async function deliver(mail: Mail): Promise<void> {
  if (env.mailTransport === "console") {
    console.info(`\n--- UniBridge email (console transport) ---\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n-------------------------------------------\n`);
    return;
  }
  throw new Error(`Unsupported MAIL_TRANSPORT: ${env.mailTransport}`);
}

async function send(mail: Mail): Promise<void> {
  try {
    await deliver(mail);
  } catch (error) {
    // A mail outage must not roll back a registration; the link can be resent.
    console.error("[mail] delivery failed", error);
  }
}

export async function sendVerificationEmail(to: string, fullName: string, url: string): Promise<void> {
  await send({
    to,
    subject: "Verify your UniBridge email",
    text: `Hello ${fullName},\n\nConfirm your email to activate your UniBridge account. This link expires in 30 minutes and works once.\n\n${url}\n\nIf you did not sign up, you can ignore this message.`,
  });
}

export async function sendPasswordResetEmail(to: string, url: string): Promise<void> {
  await send({
    to,
    subject: "Reset your UniBridge password",
    text: `We received a request to reset your UniBridge password. This link expires in 30 minutes and works once.\n\n${url}\n\nIf this was not you, no action is needed; your password stays the same.`,
  });
}

export async function sendAccountExistsNotice(to: string): Promise<void> {
  await send({
    to,
    subject: "UniBridge sign-up attempt",
    text: "Someone tried to create a UniBridge account with this email. An account already exists, so nothing changed.\n\nIf that was you, sign in or use \"Forgot password\". If not, you can ignore this message.",
  });
}
