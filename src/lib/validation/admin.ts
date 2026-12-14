import { z } from "zod";

import { PASSWORD_RULES } from "@/lib/validation/auth";

/* --------------------------------------------------------------- admin login */

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().min(5).max(254).email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(128),
  rememberDevice: z.boolean().optional().default(false),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const adminMfaSchema = z.object({
  challengeToken: z.string().trim().min(20, "Start signing in again.").max(600),
  code: z
    .string()
    .trim()
    .min(6, "Enter the 6-digit code, or a recovery code.")
    .max(20, "That code is too long."),
  rememberDevice: z.boolean().optional().default(false),
});

export type AdminMfaInput = z.infer<typeof adminMfaSchema>;

/** A recent second-factor check is required for destructive admin actions. */
export const adminStepUpSchema = z.object({
  code: z.string().trim().min(6, "Enter your current code.").max(20),
});

/* ----------------------------------------------------------------- colleges */

export const adminCollegeQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  status: z.enum(["PENDING", "ACTIVE", "SUSPENDED", "REJECTED"]).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
});

export type AdminCollegeQuery = z.infer<typeof adminCollegeQuerySchema>;

export const adminCollegeDecisionSchema = z
  .object({
    decision: z.enum(["APPROVE", "REJECT", "SUSPEND", "REACTIVATE"]),
    reason: z
      .string()
      .trim()
      .max(500, "Keep the reason under 500 characters.")
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
  })
  .refine((value) => value.decision !== "REJECT" || Boolean(value.reason), {
    message: "Give a reason when you reject a college.",
    path: ["reason"],
  });

export type AdminCollegeDecisionInput = z.infer<typeof adminCollegeDecisionSchema>;

const optionalProfileText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

/** Only the profile fields a college may correct about itself. */
export const adminCollegeProfileSchema = z
  .object({
    name: z.string().trim().min(3, "Enter the college name.").max(120).optional(),
    city: optionalProfileText(60),
    state: optionalProfileText(60),
    address: optionalProfileText(160),
    pincode: optionalProfileText(6),
    phone: optionalProfileText(20),
    website: optionalProfileText(120),
    officialEmail: z.string().trim().toLowerCase().email("Enter a valid email.").optional(),
    contactPerson: optionalProfileText(80),
    contactDesignation: optionalProfileText(60),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Change at least one field." });

export type AdminCollegeProfileInput = z.infer<typeof adminCollegeProfileSchema>;

/* ----------------------------------------------------------------- accounts */

export const adminAccountQuerySchema = z.object({
  q: optionalProfileText(80),
  role: z.enum(["STUDENT", "COLLEGE_ADMIN", "FACULTY", "PLACEMENT", "LIBRARIAN"]).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING"]).optional(),
  collegeId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).max(2000).optional(),
});

export type AdminAccountQuery = z.infer<typeof adminAccountQuerySchema>;

export const adminAccountUpdateSchema = z
  .object({
    status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
    role: z.enum(["COLLEGE_ADMIN", "FACULTY", "PLACEMENT", "LIBRARIAN"]).optional(),
    reason: z.string().trim().max(300).optional(),
    /** Corrected Student ID (roll number), unique inside the college. */
    rollNumber: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Use letters, numbers, dots, dashes or slashes.")
      .optional(),
  })
  .refine((value) => value.status || value.role || value.rollNumber, {
    message: "Change at least one field.",
  });

export type AdminAccountUpdateInput = z.infer<typeof adminAccountUpdateSchema>;

/* ------------------------------------------------------------ verifications */

export const adminVerificationSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().trim().max(300).optional(),
});

export type AdminVerificationInput = z.infer<typeof adminVerificationSchema>;

/* ----------------------------------------------------------- administrators */

export const adminInviteSchema = z
  .object({
    email: z.string().trim().toLowerCase().min(5).max(254).email("Enter a valid email address."),
    fullName: z.string().trim().min(2, "Enter their name.").max(80),
    role: z.enum(["PLATFORM_ADMIN", "COLLEGE_ADMIN"]),
    collegeId: z.string().uuid("Choose a college.").optional(),
    /** Required for a college admin, because college staff sign in with it. */
    staffId: z
      .string()
      .trim()
      .min(2, "Enter a Staff ID.")
      .max(32)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Use letters, numbers, dots, dashes or slashes.")
      .optional(),
  })
  .refine((value) => value.role !== "COLLEGE_ADMIN" || value.collegeId, {
    message: "Choose the college this administrator belongs to.",
    path: ["collegeId"],
  })
  .refine((value) => value.role !== "COLLEGE_ADMIN" || value.staffId, {
    message: "Enter the Staff ID the college issues.",
    path: ["staffId"],
  });

export type AdminInviteInput = z.infer<typeof adminInviteSchema>;

export const adminInviteAcceptSchema = z
  .object({
    token: z.string().trim().min(16, "This invitation link is not valid.").max(200),
    password: z.string().min(PASSWORD_RULES.minLength, `Use at least ${PASSWORD_RULES.minLength} characters.`).max(128),
    confirmPassword: z.string().min(1, "Repeat your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  });

export type AdminInviteAcceptInput = z.infer<typeof adminInviteAcceptSchema>;

export const adminRoleChangeSchema = z.object({
  role: z.enum(["COLLEGE_ADMIN", "FACULTY"]),
});

/* ------------------------------------------------------------------- audit */

export const adminAuditQuerySchema = z.object({
  q: optionalProfileText(80),
  outcome: z.enum(["SUCCESS", "FAILURE"]).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
});

export type AdminAuditQuery = z.infer<typeof adminAuditQuerySchema>;

/* -------------------------------------------------------------- settings */

export const adminSettingsSchema = z
  .object({
    collegeRegistrationOpen: z.boolean().optional(),
    studentRegistrationOpen: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Change at least one setting." });

export type AdminSettingsInput = z.infer<typeof adminSettingsSchema>;
