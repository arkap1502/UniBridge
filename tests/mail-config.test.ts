import { describe, expect, it } from "vitest";

import { maskAddress, resolveMailConfig } from "@/lib/mail-config";

const base = {
  transport: "smtp",
  isProd: true,
  smtpHost: "smtp.gmail.com",
  smtpUser: "ops@example.edu",
  smtpPass: "abcdefghijklmnop",
  resendApiKey: null,
};

describe("mail configuration", () => {
  it("accepts a complete Gmail SMTP setup", () => {
    const status = resolveMailConfig(base);
    expect(status).toEqual({ transport: "smtp", configured: true, reason: null });
  });

  it("refuses SMTP when the address or app password is missing", () => {
    const noUser = resolveMailConfig({ ...base, smtpUser: null });
    expect(noUser.configured).toBe(false);
    expect(noUser.reason).toContain("SMTP_USER");

    const noPass = resolveMailConfig({ ...base, smtpPass: null });
    expect(noPass.configured).toBe(false);
    expect(noPass.reason).toContain("SMTP_PASS");
  });

  it("refuses SMTP without a host", () => {
    expect(resolveMailConfig({ ...base, smtpHost: null }).configured).toBe(false);
  });

  it("treats the console transport as development only", () => {
    expect(resolveMailConfig({ ...base, transport: "console", isProd: false }).configured).toBe(true);
    expect(resolveMailConfig({ ...base, transport: "console", isProd: true }).configured).toBe(false);
  });

  it("requires a Resend key when Resend is selected", () => {
    expect(resolveMailConfig({ ...base, transport: "resend" }).configured).toBe(false);
    expect(resolveMailConfig({ ...base, transport: "resend", resendApiKey: "re_x" }).configured).toBe(
      true,
    );
  });

  it("rejects an unknown transport instead of guessing", () => {
    const status = resolveMailConfig({ ...base, transport: "mailgun" });
    expect(status.transport).toBe("none");
    expect(status.configured).toBe(false);
    expect(status.reason).toContain("mailgun");
  });

  it("never puts a secret in the reason", () => {
    const status = resolveMailConfig({ ...base, smtpUser: null });
    expect(status.reason).not.toContain(base.smtpPass);
  });

  it("masks the local part of an address for logs", () => {
    expect(maskAddress("riya.sharma@example.edu")).toBe("***@example.edu");
    expect(maskAddress("broken")).toBe("***");
  });
});
