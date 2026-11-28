import { z } from "zod";

import { WORK_MODES } from "@/lib/validation/auth";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

const year = z.coerce.number().int().min(1950).max(2100);

/* ------------------------------------------------------------------ profile */

export const studentProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name.")
      .max(80, "Keep this under 80 characters.")
      .optional(),
    department: optionalText(80),
    course: optionalText(80),
    graduationYear: year.optional(),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{6,20}$/, "Enter a valid phone number.")
      .optional(),
    domain: optionalText(80),
    preferredLocation: optionalText(80),
    preferredWorkMode: z.enum(WORK_MODES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Change at least one field.",
  });

export type StudentProfileInput = z.infer<typeof studentProfileSchema>;

/* ------------------------------------------------------------------- resume */

const resumeEducation = z.object({
  institution: z.string().trim().min(2, "Enter the institution.").max(120),
  degree: optionalText(80),
  field: optionalText(80),
  startYear: year.optional(),
  endYear: year.optional(),
  grade: optionalText(40),
});

const resumeExperience = z.object({
  organisation: z.string().trim().min(2, "Enter the organisation.").max(120),
  role: optionalText(80),
  startDate: optionalText(20),
  endDate: optionalText(20),
  description: optionalText(1200),
});

/** Links are shown as clickable hrefs, so only https is accepted. */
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

const resumeProject = z.object({
  title: z.string().trim().min(2, "Enter a project name.").max(120),
  description: optionalText(800),
  link: httpsLink,
});

const resumeSkill = z.object({
  skill: z.string().trim().min(1).max(60),
  level: optionalText(30),
});

const resumeCertificate = z.object({
  title: z.string().trim().min(2).max(120),
  issuer: optionalText(120),
  issuedOn: optionalText(30),
});

export const resumeSchema = z.object({
  headline: optionalText(120),
  summary: optionalText(1200),
  template: z.enum(["classic", "modern", "compact"]).optional(),
  education: z.array(resumeEducation).max(6).default([]),
  experience: z.array(resumeExperience).max(10).default([]),
  projects: z.array(resumeProject).max(10).default([]),
  skills: z.array(resumeSkill).max(30).default([]),
  certificates: z.array(resumeCertificate).max(12).default([]),
});

export type ResumeInput = z.infer<typeof resumeSchema>;

/* -------------------------------------------------------------- daily tests */

export const submitTestSchema = z.object({
  attemptId: z.string().uuid("That test could not be found."),
  durationSec: z.coerce.number().int().min(0).max(3 * 60 * 60).optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        chosen: z.string().trim().max(10).nullable().optional(),
      }),
    )
    .min(1, "Answer at least one question.")
    .max(30),
});

export type SubmitTestInput = z.infer<typeof submitTestSchema>;

/* -------------------------------------------------------------------- learn */

export const videoProgressSchema = z.object({
  secondsWatched: z.coerce.number().int().min(0).max(24 * 60 * 60),
  completed: z.boolean().optional(),
});

export type VideoProgressInput = z.infer<typeof videoProgressSchema>;

/* ------------------------------------------------------------------ library */

export const bookQuerySchema = z.object({
  q: optionalText(80),
  category: optionalText(60),
  subject: optionalText(60),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  availability: z.enum(["IN_STOCK", "OUT_OF_STOCK"]).optional(),
});

export const bookRequestSchema = z.object({
  title: z.string().trim().min(2, "Enter the title you need.").max(200),
  author: optionalText(120),
  subject: optionalText(60),
  semester: z.coerce.number().int().min(1).max(10).optional(),
  note: optionalText(300),
});

export type BookRequestInput = z.infer<typeof bookRequestSchema>;

export const resourceQuerySchema = z.object({
  q: optionalText(80),
  type: z.enum(["NOTES", "QUESTION_PAPER", "JOURNAL", "SYLLABUS", "OTHER"]).optional(),
  subject: optionalText(60),
  semester: z.coerce.number().int().min(1).max(10).optional(),
});

/* --------------------------------------------------------------------- jobs */

export const jobQuerySchema = z.object({
  q: optionalText(80),
  type: z.enum(["JOB", "INTERNSHIP"]).optional(),
  remote: z.enum(["true", "false"]).optional(),
  saved: z.enum(["true"]).optional(),
});

export const applyJobSchema = z.object({
  coverNote: optionalText(1000),
});

/* ------------------------------------------------------------ notifications */

export const readNotificationsSchema = z.object({
  ids: z.array(z.string().uuid()).max(50).optional(),
});

/* ------------------------------------------------------------------ privacy */

export const privacySchema = z.object({
  shareResumeWithEmployers: z.boolean().optional(),
  showOnLeaderboard: z.boolean().optional(),
  allowMentorHistory: z.boolean().optional(),
});

export type PrivacyInput = z.infer<typeof privacySchema>;
