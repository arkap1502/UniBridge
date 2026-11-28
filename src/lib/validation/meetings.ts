import { z } from "zod";

/** Room codes are short, shareable and unambiguous when read aloud. */
export const MEETING_CODE_PATTERN = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

export const meetingCreateSchema = z.object({
  title: z.string().trim().min(3, "Give the meeting a name.").max(120),
});

export type MeetingCreateInput = z.infer<typeof meetingCreateSchema>;

export const SIGNAL_KINDS = ["OFFER", "ANSWER", "CANDIDATE"] as const;

const MAX_SIGNAL_BYTES = 16 * 1024;

export const signalSchema = z.object({
  toId: z.string().uuid("Pick a participant."),
  kind: z.enum(SIGNAL_KINDS),
  /** Raw SDP or ICE candidate JSON, size-checked below. */
  payload: z.unknown(),
}).superRefine((value, ctx) => {
  const size = Buffer.byteLength(JSON.stringify(value.payload ?? null), "utf8");
  if (size > MAX_SIGNAL_BYTES) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["payload"],
      message: "That signalling payload is too large.",
    });
  }
  const payload = value.payload as { type?: unknown; sdp?: unknown; candidate?: unknown } | null;
  if (value.kind === "CANDIDATE") {
    if (!payload || typeof payload !== "object" || typeof payload.candidate !== "string") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payload"],
        message: "A candidate needs an ICE candidate string.",
      });
    }
    return;
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    typeof payload.sdp !== "string" ||
    payload.type !== value.kind.toLowerCase()
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["payload"],
      message: `${value.kind} needs an SDP description.`,
    });
  }
});

export type SignalInput = z.infer<typeof signalSchema>;

export const pollQuerySchema = z.object({
  /** Highest signal sequence the browser has already processed. */
  since: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
});
