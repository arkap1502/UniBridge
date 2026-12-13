import { describe, expect, it } from "vitest";

import {
  base32Decode,
  base32Encode,
  generateRecoveryCodes,
  generateTotpSecret,
  normaliseRecoveryCode,
  otpauthUri,
  totpAt,
  verifyTotp,
  verifyTotpStep,
} from "@/lib/auth/totp";
import {
  loginSchema,
  mfaVerifySchema,
  passwordChangeSchema,
  studentRegisterSchema,
} from "@/lib/validation/auth";

// RFC 6238 Appendix B test key (SHA-1), given here as ASCII.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890", "utf8"));

describe("TOTP", () => {
  it("matches the published RFC 6238 vectors (6 digits)", () => {
    expect(totpAt(RFC_SECRET, 59_000)).toBe("287082");
    expect(totpAt(RFC_SECRET, 1_111_111_109_000)).toBe("081804");
    expect(totpAt(RFC_SECRET, 1_111_111_111_000)).toBe("050471");
  });

  it("accepts the current code and rejects a wrong one", () => {
    const now = 1_700_000_000_000;
    const code = totpAt(RFC_SECRET, now);
    expect(verifyTotp(RFC_SECRET, code, now)).toBe(true);
    expect(verifyTotp(RFC_SECRET, "000000", now)).toBe(false);
  });

  it("allows one 30-second step of clock drift and no more", () => {
    const now = 1_700_000_000_000;
    const code = totpAt(RFC_SECRET, now);
    expect(verifyTotp(RFC_SECRET, code, now + 29_000)).toBe(true);
    expect(verifyTotp(RFC_SECRET, code, now + 95_000)).toBe(false);
  });

  it("rejects malformed codes without throwing", () => {
    expect(verifyTotp(RFC_SECRET, "12345", 1_700_000_000_000)).toBe(false);
    expect(verifyTotp(RFC_SECRET, "abcdef", 1_700_000_000_000)).toBe(false);
  });

  it("reports the accepted counter step so a code cannot be replayed", () => {
    const now = 1_700_000_000_000;
    const code = totpAt(RFC_SECRET, now);
    const step = verifyTotpStep(RFC_SECRET, code, now);
    expect(step).toBe(Math.floor(now / 1000 / 30));
    expect(verifyTotpStep(RFC_SECRET, "000000", now)).toBeNull();
  });

  it("round-trips base32 and generates a 160-bit secret", () => {
    const bytes = Buffer.from([0, 1, 2, 250, 251, 252, 255]);
    expect(base32Decode(base32Encode(bytes)).equals(bytes)).toBe(true);
    expect(base32Decode(generateTotpSecret()).length).toBe(20);
  });

  it("builds an otpauth URI an authenticator app can read", () => {
    const uri = otpauthUri(RFC_SECRET, "riya@example.edu");
    expect(uri.startsWith("otpauth://totp/UniBridge%3Ariya%40example.edu?")).toBe(true);
    expect(uri).toContain(`secret=${RFC_SECRET}`);
    expect(uri).toContain("issuer=UniBridge");
  });
});

describe("recovery codes", () => {
  it("are unique, grouped and easy to type", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const code of codes) expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });

  it("normalise spacing, case and dashes", () => {
    expect(normaliseRecoveryCode(" k7qf-2m9x ")).toBe("K7QF2M9X");
  });
});

describe("input validation", () => {
  it("drops fields a client must not set (mass assignment)", () => {
    const parsed = loginSchema.parse({
      role: "STUDENT",
      collegeId: "col-7k2m9x",
      memberId: "2024CS0147",
      password: "UniBridge#2026",
      isAdmin: true,
      collegeApproved: true,
      sessionId: "forged",
    });
    expect(parsed).not.toHaveProperty("isAdmin");
    expect(parsed).not.toHaveProperty("collegeApproved");
    expect(parsed.collegeId).toBe("COL-7K2M9X");
  });

  it("refuses a role the login flow does not define", () => {
    expect(() =>
      loginSchema.parse({
        role: "PLATFORM_ADMIN",
        collegeId: "COL-1",
        memberId: "STU-1",
        password: "x",
      }),
    ).toThrow();
  });

  it("refuses registration that tries to pick a privileged role", () => {
    const result = studentRegisterSchema.safeParse({
      fullName: "Test Student",
      collegeId: "COL-7K2M9X",
      studentId: "2024CS9999",
      department: "Computer Science",
      course: "B.Tech",
      yearOfStudy: 2,
      email: "test@example.edu",
      phone: "9876543210",
      password: "UniBridge#2026",
      confirmPassword: "UniBridge#2026",
      role: "COLLEGE_ADMIN",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).not.toHaveProperty("role");
  });

  it("requires matching passwords and a different new password", () => {
    expect(
      passwordChangeSchema.safeParse({
        currentPassword: "Old#Password1",
        password: "New#Password2",
        confirmPassword: "New#Password3",
      }).success,
    ).toBe(false);
    expect(
      passwordChangeSchema.safeParse({
        currentPassword: "Same#Password1",
        password: "Same#Password1",
        confirmPassword: "Same#Password1",
      }).success,
    ).toBe(false);
  });

  it("limits the second-factor code length", () => {
    expect(mfaVerifySchema.safeParse({ challengeToken: "x".repeat(40), code: "123456" }).success).toBe(
      true,
    );
    expect(mfaVerifySchema.safeParse({ challengeToken: "x".repeat(40), code: "1" }).success).toBe(
      false,
    );
    expect(mfaVerifySchema.safeParse({ challengeToken: "x".repeat(40), code: "1".repeat(40) }).success).toBe(
      false,
    );
  });
});
