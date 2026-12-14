import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { listAdminVerifications } from "@/lib/admin/verifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAdmin("read");
    return jsonOk({ rows: await listAdminVerifications(session) });
  } catch (error) {
    return handleApiError(error);
  }
}
