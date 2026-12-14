import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

import { env } from "@/lib/env";

type Mail = { to: string; subject: string; text: string };

let smtpTransporter: Transporter | null = null;

/** Created once per process; nodemailer pools the underlying connection. */
function getSmtpTransporter(): Transporter {
  if (smtpTransporter) return smtpTransporter;
  if (!env.smtpHost) {
    throw new Error("MAIL_TRANSPORT=smtp needs SMTP_HOST.");
  }

  smtpTransporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    ...(env.smtpUser
      ? { auth: { user: env.smtpUser, pass: env.smtpPass ?? "" } }
      : {}),
  });

  return smtpTransporter;
}

/**
 * Transactional email goes through this single seam.
 *
 * - "console" prints to the server log (development only).
 * - "resend" sends through Resend's HTTP API; no SDK dependency is needed.
 * - "smtp" sends through any SMTP server (Gmail, Mailtrap, Zoho, ...).
 *
 * Add another branch here (SES, ...) without touching any caller.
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

  if (env.mailTransport === "smtp") {
    await getSmtpTransporter().sendMail({
      from: env.mailFrom,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });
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

/** Event email for an in-app notification. Links are app paths, never tokens. */
export async function sendEventEmail(
  to: string,
  fullName: string,
  title: string,
  body: string,
  url: string,
): Promise<void> {
  await send({
    to,
    subject: title,
    text: `Hello ${fullName},\n\n${body}\n\nOpen UniBridge: ${url}\n\nYou can change email preferences in your privacy settings.`,
  });
}

/** Tells a real user that their password changed, so a takeover is visible. */
export async function sendPasswordChangedEmail(to: string, when: Date): Promise<void> {
  await send({
    to,
    subject: "Your UniBridge password was changed",
    text: `Your UniBridge password was changed on ${when.toISOString()}.\n\nEvery other signed-in device was signed out. If this was you, no action is needed. If it was not, reset your password immediately and contact your college office.`,
  });
}

/** Operator-facing alert. Contains event metadata only, never credentials. */
export async function sendSecurityAlertEmail(to: string, event: string, detail: string): Promise<void> {
  await send({
    to,
    subject: `[UniBridge security] ${event}`,
    text: `A high-risk event was recorded.\n\nEvent: ${event}\nDetail: ${detail}\nTime: ${new Date().toISOString()}\n\nReview the audit log in the platform console.`,
  });
}

export async function sendAdminInviteEmail(
  to: string,
  fullName: string,
  role: string,
  url: string,
): Promise<void> {
  const roleLabel = role === "PLATFORM_ADMIN" ? "platform super admin" : "college admin";
  await send({
    to,
    subject: "You are invited to the UniBridge admin portal",
    text: `Hello ${fullName},\n\nYou have been invited to work as a ${roleLabel} on UniBridge. Open this link to choose your password. It expires in 72 hours and works once.\n\n${url}\n\nAfter you set your password, sign in at ${env.appUrl}/admin/login and add two-step sign-in. Nobody at UniBridge will ever ask you for your password.\n\nIf you were not expecting this invitation, you can ignore this message.`,
  });
}

export async function sendAccountExistsNotice(to: string): Promise<void> {
  await send({
    to,
    subject: "UniBridge sign-up attempt",
    text: "Someone tried to create a UniBridge account with this email. An account already exists, so nothing changed.\n\nIf that was you, sign in or use \"Forgot password\". If not, you can ignore this message.",
  });
}
