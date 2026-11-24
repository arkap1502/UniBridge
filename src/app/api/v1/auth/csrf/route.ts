import { NextResponse } from "next/server";

import { issueCsrfToken } from "@/lib/auth/csrf";
import { handleApiError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const token = await issueCsrfToken();
    return NextResponse.json(
      { data: { token } },
      { headers: { "cache-control": "no-store, max-age=0" } },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
