import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { ApiError, tooManyRequests, type FieldError } from "@/lib/http";
import { env } from "@/lib/env";
import {
  checkPasswordPolicy,
  hashPassword,
  isBreachedPassword,
  type PasswordContext,
} from "@/lib/auth/password";
import { LIMITS, consumeRateLimit } from "@/lib/auth/rate-limit";
import { recordAudit } from "@/lib/auth/audit";
import { issueEmailToken } from "@/lib/auth/tokens";
import { assertMailConfigured, sendAccountExistsNotice, sendVerificationEmail } from "@/lib/mailer";
import type { CollegeRegisterInput, StudentRegisterInput } from "@/lib/validation/auth";

export type RegisterResult = {
  /** Development only: lets the UI open the emailed link without a mail server. */
  devVerificationUrl: string | null;
  /**
   * True only when the mail provider accepted the message. The account is
   * created either way, so the UI can say plainly that the email did not send.
   */
  emailSent: boolean;
};

function fieldError(field: string, message: string): ApiError {
  return new ApiError(422, "VALIDATION_ERROR", message, [{ field, message }] satisfies FieldError[]);
}

async function assertStrongPassword(password: string, context: PasswordContext): Promise<void> {
  const policy = checkPasswordPolicy(password, context);
  if (!policy.ok) throw fieldError("password", policy.message);
  if (await isBreachedPassword(password)) {
    throw fieldError("password", "That password has appeared in a data breach. Choose a new one.");
  }
}

async function guardRegistration(ip: string): Promise<void> {
  const limit = await consumeRateLimit(
    `register:ip:${ip}`,
    LIMITS.registerPerIp.limit,
    LIMITS.registerPerIp.windowMs,
  );
  if (!limit.allowed) {
    await recordAudit({ action: "auth.register.rate_limited", outcome: "FAILURE", ip });
    throw tooManyRequests(limit.retryAfterSeconds);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Any College ID is accepted at sign-up. A code that matches an existing
 * college joins that college; an unknown code opens a PENDING college record
 * named after the code, which the platform team can rename and approve later
 * from the admin portal.
 */
async function resolveCollegeForStudent(code: string) {
  const existing = await prisma.college.findUnique({ where: { code } });
  if (existing) return existing;

  try {
    return await prisma.college.create({
      data: { code, name: code, status: "PENDING" },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await prisma.college.findUnique({ where: { code } });
      if (raced) return raced;
    }
    throw error;
  }
}

async function startVerification(
  userId: string,
  email: string,
  fullName: string,
): Promise<{ url: string; emailSent: boolean }> {
  const token = await issueEmailToken(userId, "VERIFY_EMAIL");
  const url = `${env.appUrl}/verify-email?token=${encodeURIComponent(token)}`;

  try {
    await sendVerificationEmail(email, fullName, url);
    return { url, emailSent: true };
  } catch (error) {
    // The account exists and the link is valid; only delivery failed. Say so
    // instead of showing a false "check your email" message.
    await recordAudit({
      action: "auth.email.verification_failed",
      outcome: "FAILURE",
      actorId: userId,
      target: "VERIFY_EMAIL",
      detail: error instanceof Error ? error.message.slice(0, 200) : null,
    });
    return { url, emailSent: false };
  }
}

export async function registerStudent(
  input: StudentRegisterInput,
  ip: string,
): Promise<RegisterResult> {
  await guardRegistration(ip);
  // Fail before an account is created if this server cannot send the link.
  assertMailConfigured();
  await assertStrongPassword(input.password, {
    email: input.email,
    memberId: input.studentId,
    fullName: input.fullName,
  });

  const college = await resolveCollegeForStudent(input.collegeId);

  // Account enumeration guard: an existing email gets the same answer as a new
  // one, and the real owner is told by email that nothing changed.
  const existingUser = await prisma.user.findUnique({ where: { email: input.email } });
  if (existingUser) {
    await sendAccountExistsNotice(input.email);
    await recordAudit({
      action: "auth.register.student.duplicate_email",
      outcome: "FAILURE",
      ip,
    });
    return { devVerificationUrl: null, emailSent: false };
  }

  // Same non-enumeration rule as the email above: a taken Student ID gets the
  // ordinary success answer, and the real owner is warned by email instead.
  const duplicateMember = await prisma.student.findUnique({
    where: { collegeId_rollNumber: { collegeId: college.id, rollNumber: input.studentId } },
    include: { user: { select: { email: true } } },
  });
  if (duplicateMember) {
    await sendAccountExistsNotice(duplicateMember.user.email);
    await recordAudit({
      action: "auth.register.student.duplicate_member",
      outcome: "FAILURE",
      target: college.code,
      ip,
    });
    return { devVerificationUrl: null, emailSent: false };
  }

  const passwordHash = await hashPassword(input.password);
  const currentYear = new Date().getFullYear();
  const graduationYear = currentYear + (5 - input.yearOfStudy);

  let user: { id: string };
  try {
    user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: "STUDENT",
          status: "PENDING",
        },
        select: { id: true },
      });
      await tx.student.create({
        data: {
          userId: created.id,
          collegeId: college.id,
          fullName: input.fullName,
          rollNumber: input.studentId,
          department: input.department,
          course: input.course,
          admissionYear: currentYear - (input.yearOfStudy - 1),
          graduationYear,
          phone: input.phone,
          preferredLocation: input.preferredLocation ?? null,
          preferredWorkMode: input.preferredWorkMode ?? null,
        },
      });
      return created;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw fieldError("studentId", "That Student ID or email is already registered.");
    }
    throw error;
  }

  const verification = await startVerification(user.id, input.email, input.fullName);
  await recordAudit({
    action: "auth.register.student",
    outcome: "SUCCESS",
    actorId: user.id,
    target: college.code,
    ip,
  });

  return {
    devVerificationUrl: env.devLinkPreview ? verification.url : null,
    emailSent: verification.emailSent,
  };
}

export async function registerCollege(
  input: CollegeRegisterInput,
  ip: string,
): Promise<RegisterResult> {
  await guardRegistration(ip);
  assertMailConfigured();
  await assertStrongPassword(input.password, {
    email: input.officialEmail,
    memberId: input.staffId,
    fullName: input.contactPerson,
  });

  const existingCollege = await prisma.college.findFirst({
    where: { officialEmail: input.officialEmail },
  });
  const existingUser = await prisma.user.findUnique({ where: { email: input.officialEmail } });
  if (existingCollege || existingUser) {
    await sendAccountExistsNotice(input.officialEmail);
    await recordAudit({ action: "auth.register.college.duplicate_email", outcome: "FAILURE", ip });
    return { devVerificationUrl: null, emailSent: false };
  }

  const passwordHash = await hashPassword(input.password);

  let user: { id: string };
  try {
    user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: input.officialEmail,
          passwordHash,
          role: "COLLEGE_ADMIN",
          status: "PENDING",
        },
        select: { id: true },
      });
      // The College ID is issued by the platform team on approval, so it stays
      // empty until then and cannot be used to sign in yet.
      const college = await tx.college.create({
        data: {
          name: input.collegeName,
          collegeType: input.collegeType,
          university: input.university,
          registrationNo: input.registrationNo,
          address: input.address,
          city: input.city,
          state: input.state,
          pincode: input.pincode,
          officialEmail: input.officialEmail,
          phone: input.phone,
          website: input.website ?? null,
          contactPerson: input.contactPerson,
          contactDesignation: input.contactDesignation,
          status: "PENDING",
        },
      });
      await tx.collegeStaff.create({
        data: {
          userId: created.id,
          collegeId: college.id,
          staffId: input.staffId,
          fullName: input.contactPerson,
          designation: input.contactDesignation,
        },
      });
      return created;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, "REGISTRATION_CONFLICT", "That details are already registered.");
    }
    throw error;
  }

  const verification = await startVerification(user.id, input.officialEmail, input.contactPerson);
  await recordAudit({
    action: "auth.register.college",
    outcome: "SUCCESS",
    actorId: user.id,
    target: input.collegeName,
    ip,
  });

  return {
    devVerificationUrl: env.devLinkPreview ? verification.url : null,
    emailSent: verification.emailSent,
  };
}
