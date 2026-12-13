import { z } from "zod";

export const platformLoginSchema = z.object({
  email: z.string().trim().toLowerCase().min(5).max(254).email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(128),
});

export type PlatformLoginInput = z.infer<typeof platformLoginSchema>;

export const platformDecisionSchema = z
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

export type PlatformDecisionInput = z.infer<typeof platformDecisionSchema>;
