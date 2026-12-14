/**
 * Real email delivery test.
 *
 *   npm run mail:test -- you@example.com
 *
 * It checks the same environment variables the app uses, logs in to the mail
 * provider, and sends one message. It prints no password. Exit code 1 means the
 * provider refused the login or the message, so the app could not send either.
 */
import nodemailer from "nodemailer";

/**
 * Same decision as `src/lib/mail-config.ts`, repeated here so the script can run
 * with plain Node without a TypeScript path alias or a build step.
 */
function resolveMailConfig(input: {
  transport: string;
  isProd: boolean;
  smtpHost: string | null;
  smtpUser: string | null;
  smtpPass: string | null;
  resendApiKey: string | null;
}): { transport: "console" | "smtp" | "resend" | "none"; configured: boolean; reason: string | null } {
  const transport = input.transport.trim().toLowerCase();
  if (transport === "console") {
    return {
      transport: "console",
      configured: !input.isProd,
      reason: input.isProd ? "MAIL_TRANSPORT=console does not deliver mail in production." : null,
    };
  }
  if (transport === "smtp") {
    if (!input.smtpHost) return { transport: "smtp", configured: false, reason: "SMTP_HOST is not set." };
    if (!input.smtpUser || !input.smtpPass) {
      return { transport: "smtp", configured: false, reason: "SMTP_USER and SMTP_PASS are not set." };
    }
    return { transport: "smtp", configured: true, reason: null };
  }
  if (transport === "resend") {
    return input.resendApiKey
      ? { transport: "resend", configured: true, reason: null }
      : { transport: "resend", configured: false, reason: "RESEND_API_KEY is not set." };
  }
  return {
    transport: "none",
    configured: false,
    reason: `Unsupported MAIL_TRANSPORT: ${input.transport || "(empty)"}.`,
  };
}

function arg(name: string): string | null {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return null;
  const value = process.argv[index + 1];
  return value && !value.startsWith("--") ? value : null;
}

function read(name: string): string | null {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : null;
}

function fail(message: string): never {
  console.error(`[mail:test] ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const to = arg("to") ?? process.argv.slice(2).find((value) => !value.startsWith("--")) ?? null;
  if (!to || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) {
    fail("Pass a recipient: npm run mail:test -- you@example.com");
  }

  const smtpUser = read("SMTP_USER");
  const smtpPass = read("SMTP_PASS")?.replace(/\s+/g, "") ?? null;
  const transport = read("MAIL_TRANSPORT") ?? "console";
  const isProd = false;

  const status = resolveMailConfig({
    transport,
    isProd,
    smtpHost: read("SMTP_HOST"),
    smtpUser,
    smtpPass,
    resendApiKey: read("RESEND_API_KEY"),
  });

  console.log("[mail:test] transport :", status.transport);
  console.log("[mail:test] configured:", status.configured);
  if (!status.configured) fail(status.reason ?? "Email is not configured.");

  const rawFrom = read("MAIL_FROM") ?? read("EMAIL_FROM") ?? "";
  const from = rawFrom.includes("SMTP_USER")
    ? `${rawFrom.replaceAll("SMTP_USER", smtpUser ?? "")}`
    : rawFrom || `UniBridge <${smtpUser}>`;

  if (status.transport === "console") {
    console.log("[mail:test] console transport does not deliver. Set MAIL_TRANSPORT=smtp.");
    process.exit(0);
  }

  if (status.transport === "resend") {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "UniBridge email test",
        text: `This is a test from the UniBridge mail setup at ${new Date().toISOString()}.`,
      }),
    });
    if (!response.ok) fail(`Resend rejected the message (${response.status}): ${await response.text()}`);
    console.log("[mail:test] accepted by Resend:", response.headers.get("x-request-id"));
    return;
  }

  const port = Number(process.env.SMTP_PORT ?? "465");
  const transporter = nodemailer.createTransport({
    host: read("SMTP_HOST") ?? undefined,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user: smtpUser ?? "", pass: smtpPass ?? "" },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  try {
    await transporter.verify();
    console.log("[mail:test] SMTP login accepted.");
  } catch (error) {
    const value = error as { code?: string; response?: string; message?: string };
    fail(`SMTP login failed: ${value.code ?? ""} ${value.response ?? value.message ?? ""}`.trim());
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject: "UniBridge email test",
      text: `This is a test from the UniBridge mail setup at ${new Date().toISOString()}.\n\nIf you can read this, verification and reset emails will send.`,
    });
    console.log("[mail:test] accepted:", JSON.stringify(info.accepted ?? []));
    console.log("[mail:test] rejected:", JSON.stringify(info.rejected ?? []));
    console.log("[mail:test] message id:", info.messageId);
    if (Array.isArray(info.rejected) && info.rejected.length > 0) {
      fail("The provider rejected the recipient.");
    }
  } catch (error) {
    const value = error as { code?: string; response?: string; message?: string };
    fail(`Send failed: ${value.code ?? ""} ${value.response ?? value.message ?? ""}`.trim());
  } finally {
    transporter.close();
  }
}

main().catch((error) => {
  console.error("[mail:test] unexpected failure", error);
  process.exitCode = 1;
});
