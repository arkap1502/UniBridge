import "server-only";

function readSecret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    // Fail closed in production, but keep local development usable.
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be at least 32 characters.");
    }
    return "unibridge-development-only-session-secret-change-me";
  }
  return value;
}

const isProd = process.env.NODE_ENV === "production";

function readSmtpPort(): number {
  const value = Number(process.env.SMTP_PORT ?? "587");
  return Number.isInteger(value) && value > 0 && value < 65536 ? value : 587;
}

/**
 * `MAIL_FROM` wins; `EMAIL_FROM` is accepted as an alias. A placeholder that
 * still contains the literal `SMTP_USER` takes the configured Gmail address, so
 * a deployment needs to set the address in one place only.
 */
function readMailFrom(smtpUser: string | null): string {
  const value = process.env.MAIL_FROM ?? process.env.EMAIL_FROM;
  const raw = value && value.trim().length > 0 ? value.trim() : "";
  if (!raw) {
    return smtpUser ? `UniBridge <${smtpUser}>` : "UniBridge <no-reply@unibridge.local>";
  }
  if (raw.includes("SMTP_USER")) {
    return smtpUser
      ? raw.replaceAll("SMTP_USER", smtpUser)
      : "UniBridge <no-reply@unibridge.local>";
  }
  return raw;
}

function readText(name: string): string | null {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : null;
}

const smtpUser = readText("SMTP_USER");

const smtpPort = readSmtpPort();

export const env = {
  isProd,
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  sessionSecret: readSecret(),
  mailTransport: process.env.MAIL_TRANSPORT ?? "console",
  mailFrom: readMailFrom(smtpUser),
  /** Set when MAIL_TRANSPORT=resend. */
  resendApiKey: process.env.RESEND_API_KEY ?? null,
  /** Set when MAIL_TRANSPORT=smtp. Auth is optional for local relays. */
  smtpHost: readText("SMTP_HOST"),
  smtpPort,
  smtpSecure: process.env.SMTP_SECURE === "true" || smtpPort === 465,
  smtpUser,
  /** Google shows app passwords in groups of four; the spaces are not part of it. */
  smtpPass: readText("SMTP_PASS")?.replace(/\s+/g, "") ?? null,
  /**
   * Surfaces email links in the API response instead of sending mail. Off by
   * default and must be switched on with DEV_LINK_PREVIEW=true: a staging copy
   * that forgot NODE_ENV=production must not hand out reset links.
   */
  devLinkPreview: !isProd && process.env.DEV_LINK_PREVIEW === "true",
  /**
   * Two-step sign-in is enforced for privileged roles (college and platform
   * admins) unless MFA_ENFORCED=false. Off by default outside production so
   * local demo accounts keep working.
   */
  mfaEnforced:
    process.env.MFA_ENFORCED === "true"
      ? true
      : process.env.MFA_ENFORCED === "false"
        ? false
        : isProd,
  /**
   * Shared secret for the scheduled runners (job alerts, external feed sync).
   * Unset means the endpoints stay closed.
   */
  cronSecret: process.env.CRON_SECRET ?? null,
  /**
   * Where high-risk security events are mailed. Unset keeps alerts in the
   * server log only. Use a monitored operations mailbox, never a user address.
   */
  securityAlertEmail: process.env.SECURITY_ALERT_EMAIL ?? null,
  /** Licensed job feed. Without these values the sync reports "not configured". */
  jobFeedProvider: process.env.JOB_FEED_PROVIDER ?? null,
  jobFeedUrl: process.env.JOB_FEED_URL ?? null,
  jobFeedApiKey: process.env.JOB_FEED_API_KEY ?? null,
  /**
   * Temporary development switch: lets signed-out visitors open /dashboard so the
   * app screens can be built without a session. Never active in production.
   * Enable with DEV_AUTH_BYPASS=true in .env; unset or false for real auth.
   */
  devAuthBypass: !isProd && process.env.DEV_AUTH_BYPASS === "true",
  /**
   * Development-only one-click demo accounts on the sign-in page. The demo
   * college, student and staff records are created on demand; they never exist
   * in production because this flag is false there.
   */
  demoAccounts: !isProd,
} as const;
