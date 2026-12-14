import { handleApiError, jsonOk } from "@/lib/http";
import { requireAdmin } from "@/lib/admin/access";
import { getAdminOverview } from "@/lib/admin/overview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAdmin("read");
    return jsonOk(await getAdminOverview(session));
  } catch (error) {
    return handleApiError(error);
  }
}
