import { handleApiError, jsonOk } from "@/lib/http";
import { requirePlatformSession } from "@/lib/platform/access";
import { listPlatformAudit } from "@/lib/platform/colleges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePlatformSession();
    return jsonOk(await listPlatformAudit(50));
  } catch (error) {
    return handleApiError(error);
  }
}
