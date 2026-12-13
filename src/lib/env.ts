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

export const env = {
  isProd,
  appUrl: (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  sessionSecret: readSecret(),
  mailTransport: process.env.MAIL_TRANSPORT ?? "console",
  mailFrom: process.env.MAIL_FROM ?? "UniBridge <no-reply@unibridge.local>",
  /** Set when MAIL_TRANSPORT=resend. */
  resendApiKey: process.env.RESEND_API_KEY ?? null,
  /** Set when MAIL_TRANSPORT=smtp. Auth is optional for local relays. */
  smtpHost: process.env.SMTP_HOST ?? null,
  smtpPort: readSmtpPort(),
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: process.env.SMTP_USER ?? null,
  smtpPass: process.env.SMTP_PASS ?? null,
  /** Development-only: surfaces email links in the UI instead of sending mail. */
  devLinkPreview: !isProd && process.env.DEV_LINK_PREVIEW !== "false",
  /**
   * Shared secret for the scheduled runners (job alerts, external feed sync).
   * Unset means the endpoints stay closed.
   */
  cronSecret: process.env.CRON_SECRET ?? null,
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
