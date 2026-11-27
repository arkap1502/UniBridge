import { isIP } from "node:net";

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { z } from "zod";

import { env } from "@/lib/env";

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  status: number;
  code: string;
  details?: FieldError[];
  retryAfterSeconds?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: FieldError[],
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const NO_STORE = { "cache-control": "no-store, max-age=0" } as const;

export function jsonOk(data: unknown, status = 200): NextResponse {
  return NextResponse.json({ data }, { status, headers: NO_STORE });
}

export function jsonError(error: ApiError): NextResponse {
  return NextResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    },
    {
      status: error.status,
      headers: {
        ...NO_STORE,
        ...(error.retryAfterSeconds ? { "retry-after": String(error.retryAfterSeconds) } : {}),
      },
    },
  );
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) return jsonError(error);
  // Internals stay in the server log; the client sees a generic message.
  console.error("[api] unhandled error", error);
  return jsonError(new ApiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again."));
}

const MAX_BODY_BYTES = 32 * 1024;

function validate<S extends z.ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details: FieldError[] = result.error.issues.map((issue) => ({
      field: String(issue.path[0] ?? "form"),
      message: issue.message,
    }));
    throw new ApiError(422, "VALIDATION_ERROR", "Please check the highlighted fields.", details);
  }
  return result.data;
}

export async function readJson<S extends z.ZodTypeAny>(
  request: NextRequest,
  schema: S,
): Promise<z.infer<S>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Send this request as JSON.");
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new ApiError(413, "PAYLOAD_TOO_LARGE", "That request is too large.");
  }

  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > MAX_BODY_BYTES) {
    throw new ApiError(413, "PAYLOAD_TOO_LARGE", "That request is too large.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "That request could not be read.");
  }

  return validate(schema, parsed);
}

export function readQuery<S extends z.ZodTypeAny>(request: NextRequest, schema: S): z.infer<S> {
  const entries: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    if (!(key in entries)) entries[key] = value;
  });
  return validate(schema, entries);
}

const SESSION_LIMIT_HEADERS = ["x-real-ip", "x-forwarded-for"] as const;

/**
 * Best-effort client IP for rate limits and audit rows.
 *
 * Only real IPv4/IPv6 values are accepted. Previously any hex-looking string
 * was accepted, which let a caller send a different forged header per request
 * to mint unlimited rate-limit buckets and bypass login/reset limits. Headers
 * are still trusted only because the app is expected to sit behind a proxy; the
 * value must additionally parse as an address.
 */
export function clientIp(request: NextRequest): string {
  for (const header of SESSION_LIMIT_HEADERS) {
    const raw = request.headers.get(header);
    const candidate = header === "x-forwarded-for" ? raw?.split(",")[0]?.trim() : raw?.trim();
    if (candidate && isIP(candidate) !== 0) return candidate;
  }
  return "unknown";
}

const LOCAL_HOSTS = new Set(["localhost:3000", "127.0.0.1:3000", "localhost:3001", "127.0.0.1:3001"]);

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

/**
 * Defence against CSRF and cross-origin form posts.
 * Browsers always send Origin on cross-origin POSTs; if it is missing we fall
 * back to Fetch Metadata and reject anything that is not same-origin.
 */
export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get("origin");
  const expectedHost = hostOf(env.appUrl);

  if (origin) {
    const originHost = hostOf(origin);
    const allowed =
      originHost !== null &&
      (originHost === expectedHost || (!env.isProd && LOCAL_HOSTS.has(originHost)));
    if (!allowed) {
      throw new ApiError(403, "ORIGIN_NOT_ALLOWED", "This request was blocked.");
    }
    return;
  }

  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    throw new ApiError(403, "ORIGIN_NOT_ALLOWED", "This request was blocked.");
  }
}

export function tooManyRequests(retryAfterSeconds: number): ApiError {
  return new ApiError(
    429,
    "RATE_LIMITED",
    "Too many attempts. Please wait a few minutes and try again.",
    undefined,
    Math.max(1, retryAfterSeconds),
  );
}
