import { z } from "zod";

export const USER_ROLES = ["STUDENT", "COLLEGE_STAFF"] as const;
export const COLLEGE_TYPES = ["GOVERNMENT", "PRIVATE", "AUTONOMOUS", "DEEMED", "OTHER"] as const;
export const WORK_MODES = ["ONSITE", "HYBRID", "REMOTE"] as const;
export const DEPARTMENTS = [
  "Computer Science",
  "Information Technology",
  "Electronics",
  "Mechanical",
  "Civil",
  "Commerce",
  "Management",
  "Medical",
  "Pharmacy",
  "Education",
  "Arts and Humanities",
  "Law",
] as const;
export const YEARS_OF_STUDY = [1, 2, 3, 4, 5, 6] as const;

const name = z
  .string()
  .trim()
  .min(2, "Enter your full name.")
  .max(80, "Keep this under 80 characters.")
  .regex(/^[\p{L}][\p{L}\s.'-]*$/u, "Use letters, spaces, apostrophes or hyphens.");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, "Enter your email address.")
  .max(254, "That email address is too long.")
  .email("Enter a valid email address.");

/**
 * College IDs are issued by each college and formats vary (COL-7K2M9X,
 * CIT/2024/014, WB-12345 …), so no pattern is enforced. The value is trimmed
 * and upper-cased so a code matches however it is typed.
 */
const collegeCode = z
  .string()
  .trim()
  .toUpperCase()
  .min(2, "Enter your College ID.")
  .max(32, "Keep the College ID under 32 characters.");

const memberId = z
  .string()
  .trim()
  .min(3, "Enter your ID.")
  .max(32, "Keep your ID under 32 characters.")
  .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Use letters, numbers, dots, dashes or slashes.");

/**
 * Local development relaxes the password rules so test accounts are quick to
 * create while the app is being built. Production keeps the policy in
 * security.md: 10+ characters, checked against common and breached lists.
 */
export const PASSWORD_RULES = {
  relaxed: process.env.NODE_ENV !== "production",
  minLength: process.env.NODE_ENV !== "production" ? 8 : 10,
} as const;

export const PASSWORD_HINT = PASSWORD_RULES.relaxed
  ? "8+ characters, with letters plus a number or symbol."
  : "10+ characters. Mix letters, numbers and a symbol.";

const password = z
  .string()
  .min(PASSWORD_RULES.minLength, `Use at least ${PASSWORD_RULES.minLength} characters.`)
  .max(128, "Use 128 characters or fewer.");

const mobile = z
  .string()
  .trim()
  .regex(/^(\+91[-\s]?)?[6-9]\d{9}$/, "Enter a valid 10-digit mobile number.");

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{6,20}$/, "Enter a valid phone number.");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const loginSchema = z.object({
  role: z.enum(USER_ROLES),
  collegeId: collegeCode,
  memberId,
  password: z.string().min(1, "Enter your password.").max(128, "Use 128 characters or fewer."),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const studentRegisterSchema = z
  .object({
    fullName: name,
    collegeId: collegeCode,
    studentId: memberId,
    department: z.enum(DEPARTMENTS, {
      errorMap: () => ({ message: "Choose your department." }),
    }),
    course: z.string().trim().min(2, "Enter your course.").max(80, "Keep this under 80 characters."),
    yearOfStudy: z.coerce
      .number({ invalid_type_error: "Choose your year of study." })
      .int("Choose your year of study.")
      .min(1, "Choose your year of study.")
      .max(6, "Choose your year of study."),
    email,
    phone: mobile,
    preferredLocation: optionalText(80),
    preferredWorkMode: z.enum(WORK_MODES).optional(),
    password,
    confirmPassword: z.string().min(1, "Repeat your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  });

export type StudentRegisterInput = z.infer<typeof studentRegisterSchema>;

export const collegeRegisterSchema = z
  .object({
    collegeName: z.string().trim().min(3, "Enter the college name.").max(120, "Keep this under 120 characters."),
    collegeType: z.enum(COLLEGE_TYPES, {
      errorMap: () => ({ message: "Choose the college type." }),
    }),
    university: z.string().trim().min(2, "Enter the university or affiliation.").max(120, "Keep this under 120 characters."),
    registrationNo: z
      .string()
      .trim()
      .min(3, "Enter the registration or affiliation number.")
      .max(60, "Keep this under 60 characters."),
    address: z.string().trim().min(5, "Enter the street address.").max(160, "Keep this under 160 characters."),
    city: z.string().trim().min(2, "Enter the city.").max(60, "Keep this under 60 characters."),
    state: z.string().trim().min(2, "Enter the state.").max(60, "Keep this under 60 characters."),
    pincode: z.string().trim().regex(/^\d{5,6}$/, "Enter a valid PIN code."),
    officialEmail: email,
    phone,
    website: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined))
      .refine(
        (value) => value === undefined || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value),
        "Enter a full URL starting with https://",
      ),
    contactPerson: name,
    contactDesignation: z
      .string()
      .trim()
      .min(2, "Enter the designation.")
      .max(60, "Keep this under 60 characters."),
    staffId: memberId,
    password,
    confirmPassword: z.string().min(1, "Repeat your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  });

export type CollegeRegisterInput = z.infer<typeof collegeRegisterSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, "This verification link is not valid.").max(200),
});

export const resendVerificationSchema = z.object({ email });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, "This reset link is not valid.").max(200),
    password,
    confirmPassword: z.string().min(1, "Repeat your password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  });

export const organisationLookupSchema = z.object({
  code: z.string().trim().toUpperCase().max(32, "Keep the College ID under 32 characters."),
});

/* --------------------------------------------------------- second factor */

const mfaCode = z
  .string()
  .trim()
  .min(6, "Enter the 6-digit code, or a recovery code.")
  .max(20, "That code is too long.");

const challengeToken = z.string().trim().min(20, "Start signing in again.").max(600);

export const mfaVerifySchema = z.object({
  challengeToken,
  code: mfaCode,
});

export const mfaSetupSchema = z.object({
  challengeToken: challengeToken.optional(),
});

export const mfaEnableSchema = z.object({
  challengeToken: challengeToken.optional(),
  code: mfaCode,
});

export const mfaDisableSchema = z.object({
  password: z.string().min(1, "Enter your password.").max(128),
  code: mfaCode,
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(128),
    password,
    confirmPassword: z.string().min(1, "Repeat your new password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Both passwords must match.",
    path: ["confirmPassword"],
  })
  .refine((value) => value.password !== value.currentPassword, {
    message: "Choose a password you have not used here.",
    path: ["password"],
  });

export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
