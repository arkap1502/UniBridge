import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { ApiError, handleApiError, jsonOk } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { previewBookImport } from "@/lib/college/library-stock";
import { bookImportSchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** CSV files can exceed the default JSON cap, so this route reads raw text. */
const MAX_CSV_BYTES = 220 * 1024;

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Send this request as JSON.");
    }

    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > MAX_CSV_BYTES) {
      throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Keep the CSV file under 200 KB.");
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new ApiError(400, "INVALID_JSON", "That request could not be read.");
    }

    const result = bookImportSchema.safeParse(parsed);
    if (!result.success) {
      throw new ApiError(
        422,
        "VALIDATION_ERROR",
        result.error.issues[0]?.message ?? "Check the CSV.",
      );
    }

    return jsonOk(await previewBookImport(session.collegeId, result.data));
  } catch (error) {
    return handleApiError(error);
  }
}
