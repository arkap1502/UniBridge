/**
 * Pure mail configuration check.
 *
 * Keeping this out of `mailer.ts` means the decision "can this deployment
 * actually send an email?" can be unit tested without a network, a database or
 * a running server. The mailer and the health page both read this result.
 */

export type MailTransportName = "console" | "smtp" | "resend" | "none";

export type MailConfigInput = {
  transport: string;
  isProd: boolean;
  smtpHost: string | null;
  smtpUser: string | null;
  smtpPass: string | null;
  resendApiKey: string | null;
};

export type MailConfig = {
  transport: MailTransportName;
  configured: boolean;
  /** Short, safe explanation when `configured` is false. Never holds a secret. */
  reason: string | null;
};

export function resolveMailConfig(input: MailConfigInput): MailConfig {
  const transport = input.transport.trim().toLowerCase();

  if (transport === "console") {
    return {
      transport: "console",
      // Printing to the server log is a development aid, not delivery.
      configured: !input.isProd,
      reason: input.isProd
        ? "MAIL_TRANSPORT=console does not deliver mail in production."
        : null,
    };
  }

  if (transport === "smtp") {
    if (!input.smtpHost) {
      return {
        transport: "smtp",
        configured: false,
        reason: "SMTP_HOST is not set.",
      };
    }
    if (!input.smtpUser || !input.smtpPass) {
      return {
        transport: "smtp",
        configured: false,
        reason: "SMTP_USER and SMTP_PASS are not set.",
      };
    }
    return { transport: "smtp", configured: true, reason: null };
  }

  if (transport === "resend") {
    if (!input.resendApiKey) {
      return {
        transport: "resend",
        configured: false,
        reason: "RESEND_API_KEY is not set.",
      };
    }
    return { transport: "resend", configured: true, reason: null };
  }

  return {
    transport: "none",
    configured: false,
    reason: `Unsupported MAIL_TRANSPORT: ${input.transport || "(empty)"}.`,
  };
}

/** Hides the local part so a log line identifies the domain, not the person. */
export function maskAddress(address: string): string {
  const at = address.lastIndexOf("@");
  if (at < 1) return "***";
  const domain = address.slice(at + 1);
  return `***@${domain}`;
}
