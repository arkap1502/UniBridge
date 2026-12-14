import { handleApiError, jsonOk } from "@/lib/http";
import { requireSuperAdmin } from "@/lib/admin/access";
import { getSystemHealth } from "@/lib/admin/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSuperAdmin("read");
    return jsonOk(await getSystemHealth());
  } catch (error) {
    return handleApiError(error);
  }
}
