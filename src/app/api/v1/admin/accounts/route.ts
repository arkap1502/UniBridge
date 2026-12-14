import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { listAdminAccounts } from "@/lib/admin/accounts";
import { adminAccountQuerySchema } from "@/lib/validation/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin("read");
    const query = readQuery(request, adminAccountQuerySchema);
    return jsonOk(await listAdminAccounts(session, query));
  } catch (error) {
    return handleApiError(error);
  }
}
