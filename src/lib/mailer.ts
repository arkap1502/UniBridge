import "server-only";

import { env } from "@/lib/env";

type Mail = { to: string; subject: string; text: string };

/**
 * Transactional email goes through this single seam.
 *
 * - "console" prints to the server log (development only).
 * - "resend" sends through Resend's HTTP API; no SDK dependency is needed.
 *
 * Add another branch here (SES, SMTP, ...) without touching any caller.
 */
async function deliver(mail: Mail): Promise<void> {
  if (env.mailTransport === "console") {
    console.info(`\n--- UniBridge email (console transport) ---\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n-------------------------------------------\n`);
    return;
  }

  if (env.mailTransport === "resend") {
    if (!env.resendApiKey) {
      throw new Error("MAIL_TRANSPORT=resend needs RESEND_API_KEY.");
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.mailFrom,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
      }),
    });

    if (!response.ok) {
      throw new Error(`Resend rejected the email (${response.status}): ${await response.text()}`);
    }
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
