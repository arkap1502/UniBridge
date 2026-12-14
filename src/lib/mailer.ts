import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

import { env } from "@/lib/env";
import { ApiError } from "@/lib/http";
import { maskAddress, resolveMailConfig, type MailConfig } from "@/lib/mail-config";

type Mail = { to: string; subject: string; text: string };

/** A send failed for a real reason: bad login, blocked port, rejected sender. */
export class MailDeliveryError extends Error {
  code: string;

  constructor(message: string, code = "MAIL_DELIVERY_FAILED") {
    super(message);
    this.name = "MailDeliveryError";
    this.code = code;
  }
}

let smtpTransporter: Transporter | null = null;

export function mailStatus(): MailConfig {
  return resolveMailConfig({
    transport: env.mailTransport,
    isProd: env.isProd,
    smtpHost: env.smtpHost,
    smtpUser: env.smtpUser,
    smtpPass: env.smtpPass,
    resendApiKey: env.resendApiKey,
  });
}

/**
 * Called before an account is created or a link is issued, so a deployment
 * with no working mail answers 503 instead of promising an email it cannot
 * send. The message says what to fix, and never includes a credential.
 */
export function assertMailConfigured(): void {
  const status = mailStatus();
  if (status.configured) return;
  throw new ApiError(
    503,
    "MAIL_NOT_CONFIGURED",
    `Email delivery is not set up on this server yet. ${status.reason ?? ""}`.trim(),
  );
}

/** Created once per process; nodemailer pools the underlying connection. */
function getSmtpTransporter(): Transporter {
  if (smtpTransporter) return smtpTransporter;
  if (!env.smtpHost) {
    throw new MailDeliveryError("SMTP_HOST is not set.", "MAIL_NOT_CONFIGURED");
  }

  smtpTransporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    ...(env.smtpUser
      ? { auth: { user: env.smtpUser, pass: env.smtpPass ?? "" } }
      : {}),
    // A stuck connection must not hold a sign-up or reset request open.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    tls: { minVersion: "TLSv1.2" },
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
 * A failure throws `MailDeliveryError`. The old version swallowed it, which let
 * the API report a successful sign-up while no mail left the building.
 */
async function deliver(mail: Mail): Promise<string | null> {
  const status = mailStatus();

  if (status.transport === "console") {
    if (env.isProd) {
      throw new MailDeliveryError(
        "MAIL_TRANSPORT=console does not deliver mail in production.",
        "MAIL_NOT_CONFIGURED",
      );
    }
    console.info(
      `\n--- UniBridge email (console transport) ---\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n-------------------------------------------\n`,
    );
    return null;
  }

  if (status.transport === "resend") {
    if (!env.resendApiKey) {
      throw new MailDeliveryError("RESEND_API_KEY is not set.", "MAIL_NOT_CONFIGURED");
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
      const body = await response.text().catch(() => "");
      // Resend returns a JSON error; keep it short and free of credentials.
      throw new MailDeliveryError(
        `Resend rejected the email (${response.status}). ${body.slice(0, 200)}`.trim(),
        `RESEND_${response.status}`,
      );
    }
    return response.headers.get("x-request-id");
  }

  if (status.transport === "smtp") {
    const info = await getSmtpTransporter().sendMail({
      from: env.mailFrom,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });

    const rejected = Array.isArray(info.rejected) ? info.rejected : [];
    if (rejected.length > 0) {
      throw new MailDeliveryError(
        `The SMTP server rejected the recipient (${rejected.join(", ")}).`,
        "MAIL_REJECTED",
      );
    }
    return typeof info.messageId === "string" ? info.messageId : null;
  }

  throw new MailDeliveryError(
    status.reason ?? "Email transport is not configured.",
    "MAIL_NOT_CONFIGURED",
  );
}

type SafeError = { code: string; message: string; provider: string | null };

/** Turns any provider error into text safe for a log line. */
function describeFailure(error: unknown): SafeError {
  if (error instanceof MailDeliveryError) {
    return { code: error.code, message: error.message, provider: null };
  }

  const value = error as {
    code?: unknown;
    command?: unknown;
    response?: unknown;
    message?: unknown;
  };

  const code = typeof value?.code === "string" ? value.code : "MAIL_DELIVERY_FAILED";
  const response = typeof value?.response === "string" ? value.response : null;
  const message =
    response ??
    (typeof value?.message === "string" ? value.message : "The mail provider did not accept the message.");

  return { code, message: message.slice(0, 300), provider: response ? "smtp" : null };
}

/** Required mail: the caller promised the user this message. Throws on failure. */
async function send(mail: Mail): Promise<void> {
  try {
    const id = await deliver(mail);
    console.info("[mail] sent", {
      to: maskAddress(mail.to),
      subject: mail.subject,
      messageId: id,
    });
  } catch (error) {
    const failure = describeFailure(error);
    // Full provider detail stays in the server log. Never log a password.
    console.error("[mail] delivery failed", {
      to: maskAddress(mail.to),
      subject: mail.subject,
      code: failure.code,
      provider: failure.provider,
      detail: failure.message,
    });
    throw new MailDeliveryError(failure.message, failure.code);
  }
}

/** Courtesy mail: a failure must not break the request that caused it. */
async function sendBestEffort(mail: Mail): Promise<void> {
  try {
    await send(mail);
  } catch (error) {
    console.error("[mail] courtesy message skipped", {
      to: maskAddress(mail.to),
      subject: mail.subject,
      reason: error instanceof MailDeliveryError ? error.message : "unknown",
    });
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
  await sendBestEffort({
    to,
    subject: title,
    text: `Hello ${fullName},\n\n${body}\n\nOpen UniBridge: ${url}\n\nYou can change email preferences in your privacy settings.`,
  });
}

/** Tells a real user that their password changed, so a takeover is visible. */
export async function sendPasswordChangedEmail(to: string, when: Date): Promise<void> {
  await sendBestEffort({
    to,
    subject: "Your UniBridge password was changed",
    text: `Your UniBridge password was changed on ${when.toISOString()}.\n\nEvery other signed-in device was signed out. If this was you, no action is needed. If it was not, reset your password immediately and contact your college office.`,
  });
}

/** Operator-facing alert. Contains event metadata only, never credentials. */
export async function sendSecurityAlertEmail(to: string, event: string, detail: string): Promise<void> {
  await sendBestEffort({
    to,
    subject: `[UniBridge security] ${event}`,
    text: `A high-risk event was recorded.\n\nEvent: ${event}\nDetail: ${detail}\nTime: ${new Date().toISOString()}\n\nReview the audit log in the platform console.`,
  });
}

export async function sendAccountExistsNotice(to: string): Promise<void> {
  await sendBestEffort({
    to,
    subject: "UniBridge sign-up attempt",
    text: "Someone tried to create a UniBridge account with this email. An account already exists, so nothing changed.\n\nIf that was you, sign in or use \"Forgot password\". If not, you can ignore this message.",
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

/**
 * A real connection and login check, used by `npm run mail:test` and by a
 * deployment smoke test. Returns the provider answer, never a credential.
 */
export async function verifyMailTransport(): Promise<{ ok: boolean; detail: string }> {
  const status = mailStatus();
  if (!status.configured) {
    return { ok: false, detail: status.reason ?? "Email is not configured." };
  }
  if (status.transport !== "smtp") {
    return { ok: true, detail: `${status.transport} is configured.` };
  }

  try {
    await getSmtpTransporter().verify();
    return { ok: true, detail: "SMTP login accepted." };
  } catch (error) {
    const failure = describeFailure(error);
    return { ok: false, detail: `${failure.code}: ${failure.message}` };
  }
}
