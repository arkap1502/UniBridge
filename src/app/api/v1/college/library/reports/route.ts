import type { NextRequest } from "next/server";

import { handleApiError, jsonOk } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { getLibraryReport, type ReportKind } from "@/lib/college/library-stock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS: ReportKind[] = ["OUT_OF_STOCK", "LOW_STOCK", "OVERDUE", "MOST_ISSUED"];

export async function GET(request: NextRequest) {
  try {
    const session = await requireCollegeSession("read", LIBRARY_ROLES);
    const type = request.nextUrl.searchParams.get("type") ?? "OUT_OF_STOCK";
    const q = request.nextUrl.searchParams.get("q")?.trim() || undefined;
    const kind = (KINDS as string[]).includes(type) ? (type as ReportKind) : "OUT_OF_STOCK";
    return jsonOk({ type: kind, rows: await getLibraryReport(session.collegeId, kind, q) });
  } catch (error) {
    return handleApiError(error);
  }
}
