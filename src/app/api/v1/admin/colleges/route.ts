import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { listAdminColleges } from "@/lib/admin/colleges";
import { adminCollegeQuerySchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin("read");
    const query = readQuery(request, adminCollegeQuerySchema);
    return jsonOk(await listAdminColleges(session, query));
  } catch (error) {
    return handleApiError(error);
  }
}
