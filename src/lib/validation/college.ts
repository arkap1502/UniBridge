import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

const httpsLink = z
  .string()
  .trim()
  .max(200, "Keep this under 200 characters.")
  .refine(
    (value) => value === "" || /^https:\/\/[^\s]+$/i.test(value),
    "Use a full https:// link.",
  )
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const day = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const page = z.coerce.number().int().min(1).max(500).optional();

/* ----------------------------------------------------------------- students */

export const collegeStudentQuerySchema = z.object({
  q: optionalText(80),
  department: optionalText(60),
  /** Year of study, 1-6; mapped to a graduation year. */
  year: z.coerce.number().int().min(1).max(6).optional(),
  status: z.enum(["PENDING", "NEEDS_HELP", "ON_TRACK", "PLACEMENT_READY"]).optional(),
  page,
});

export type CollegeStudentQuery = z.infer<typeof collegeStudentQuerySchema>;

export const verificationDecisionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  note: optionalText(300),
});

export type VerificationDecisionInput = z.infer<typeof verificationDecisionSchema>;

/* -------------------------------------------------------------- placements */

export const opportunitySchema = z.object({
  title: z.string().trim().min(3, "Enter the role title.").max(120),
  employerName: z.string().trim().min(2, "Enter the company name.").max(120),
  type: z.enum(["JOB", "INTERNSHIP"]),
  description: z
    .string()
    .trim()
    .min(20, "Describe the role in at least 20 characters.")
    .max(4000, "Keep the description under 4000 characters."),
  domain: optionalText(80),
  requiredSkills: z
    .array(z.string().trim().min(1).max(40))
    .max(15, "List at most 15 skills.")
    .default([]),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  graduationYear: z.coerce.number().int().min(2000).max(2100).optional(),
  location: optionalText(120),
  workMode: z.enum(["ONSITE", "REMOTE", "HYBRID"]).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"]).optional(),
  experienceLevel: z
    .enum(["INTERNSHIP", "FRESHER", "ENTRY", "ASSOCIATE", "MID", "SENIOR"])
    .optional(),
  salaryMin: z.coerce.number().int().min(0).max(100_000_000).optional(),
  salaryMax: z.coerce.number().int().min(0).max(100_000_000).optional(),
  payText: optionalText(60),
  applyBy: day,
  infoUrl: httpsLink,
  isOpen: z.boolean().optional(),
});

export type OpportunityInput = z.infer<typeof opportunitySchema>;

export const opportunityUpdateSchema = opportunitySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one field.",
  });

export type OpportunityUpdateInput = z.infer<typeof opportunityUpdateSchema>;

export const employerVerifySchema = z.object({
  verified: z.boolean(),
});

export const placementQuerySchema = z.object({
  q: optionalText(80),
  status: z.enum(["OPEN", "CLOSED"]).optional(),
});

export type PlacementQuery = z.infer<typeof placementQuerySchema>;

export const applicationStatusSchema = z.object({
  status: z.enum(["APPLIED", "SHORTLISTED", "INTERVIEW", "OFFERED", "REJECTED", "JOINED"]),
  note: optionalText(300),
});

/* ------------------------------------------------------------------ videos */

export const videoCreateSchema = z
  .object({
    title: z.string().trim().min(3, "Enter a title.").max(140),
    courseId: z.string().uuid("Choose a course.").optional(),
    courseTitle: optionalText(120),
    department: optionalText(80),
    domain: optionalText(80),
    tag: optionalText(40),
    durationSec: z.coerce.number().int().min(1).max(24 * 60 * 60).optional(),
    storageKey: optionalText(300),
    mimeType: optionalText(60),
  })
  .refine((value) => Boolean(value.courseId || value.courseTitle), {
    message: "Choose a course or name a new one.",
    path: ["courseId"],
  });

export type VideoCreateInput = z.infer<typeof videoCreateSchema>;

export const videoUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    durationSec: z.coerce.number().int().min(1).max(24 * 60 * 60).optional(),
    position: z.coerce.number().int().min(0).max(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one field.",
  });

/* ----------------------------------------------------------------- library */

export const collegeBookQuerySchema = z.object({
  q: optionalText(80),
  category: optionalText(60),
  stock: z.enum(["IN_STOCK", "OUT_OF_STOCK"]).optional(),
  page,
});

export const bookSchema = z.object({
  title: z.string().trim().min(1, "Enter the title.").max(200),
  author: optionalText(120),
  isbn: optionalText(20),
  publisher: optionalText(120),
  edition: optionalText(40),
  language: optionalText(40),
  category: optionalText(60),
  shelfLocation: optionalText(40),
  subject: optionalText(60),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  totalCopies: z.coerce.number().int().min(1).max(10_000),
});

export type BookInput = z.infer<typeof bookSchema>;

export const bookUpdateSchema = bookSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one field.",
  });

export type BookUpdateInput = z.infer<typeof bookUpdateSchema>;

export const STOCK_REASONS = [
  "ADDED",
  "LOST",
  "DAMAGED",
  "CORRECTION",
  "IMPORTED",
  "ISSUED",
  "RETURNED",
] as const;

export const stockAdjustSchema = z.object({
  reason: z.enum(STOCK_REASONS),
  changeQty: z.coerce
    .number()
    .int("Use a whole number.")
    .min(-10_000)
    .max(10_000)
    .refine((value) => value !== 0, "Enter a change other than zero."),
  note: optionalText(300),
});

export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;

export const bookImportSchema = z.object({
  csv: z.string().min(1, "Paste or upload a CSV file.").max(200_000),
  commit: z.boolean().optional(),
});

export type BookImportInput = z.infer<typeof bookImportSchema>;

export const issueBookSchema = z.object({
  rollNumber: z.string().trim().min(1, "Enter a Student ID.").max(32),
  days: z.coerce.number().int().min(1).max(60).optional(),
});

export const reservationActionSchema = z.object({
  action: z.enum(["READY", "FULFIL", "CANCEL"]),
  note: optionalText(200),
});

export type ReservationActionInput = z.infer<typeof reservationActionSchema>;

export const bookRequestDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: optionalText(300),
});

export const RESOURCE_TYPES = ["NOTES", "QUESTION_PAPER", "JOURNAL", "SYLLABUS", "OTHER"] as const;

export const resourceQuerySchema = z.object({
  q: optionalText(80),
  type: z.enum(RESOURCE_TYPES).optional(),
  subject: optionalText(60),
  semester: z.coerce.number().int().min(1).max(10).optional(),
});

export const resourceSchema = z.object({
  title: z.string().trim().min(3, "Enter a title.").max(200),
  description: optionalText(600),
  type: z.enum(RESOURCE_TYPES),
  subject: optionalText(60),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  department: optionalText(80),
  storageKey: z.string().trim().min(3, "Upload the file first.").max(300),
  mimeType: optionalText(60),
  sizeBytes: z.coerce.number().int().min(1).max(200 * 1024 * 1024).optional(),
});

export type ResourceInput = z.infer<typeof resourceSchema>;

export const resourceUpdateSchema = resourceSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Change at least one field." });

export type ResourceUpdateInput = z.infer<typeof resourceUpdateSchema>;

/* ------------------------------------------------------------ announcements */

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Enter a title.").max(140, "Keep the title under 140 characters."),
  body: z.string().trim().min(5, "Write the announcement.").max(4000, "Keep this under 4000 characters."),
  publish: z.boolean().optional(),
});

export const announcementUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    body: z.string().trim().min(5).max(4000).optional(),
    published: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one field.",
  });

/* ------------------------------------------------------------------- staff */

export const staffInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  fullName: z.string().trim().min(2, "Enter their name.").max(80),
  staffId: z.string().trim().min(2, "Enter a Staff ID.").max(32),
  designation: optionalText(80),
  role: z.enum(["COLLEGE_ADMIN", "FACULTY", "PLACEMENT", "LIBRARIAN"]),
});

export type StaffInviteInput = z.infer<typeof staffInviteSchema>;

export const staffUpdateSchema = z
  .object({
    role: z.enum(["COLLEGE_ADMIN", "FACULTY", "PLACEMENT", "LIBRARIAN"]).optional(),
    designation: optionalText(80),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one field.",
  });
