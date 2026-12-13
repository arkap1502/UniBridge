import { handleApiError, jsonOk } from "@/lib/http";
import { requirePlatformSession } from "@/lib/platform/access";
import { getPlatformOverview } from "@/lib/platform/colleges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePlatformSession();
    return jsonOk(await getPlatformOverview());
  } catch (error) {
    return handleApiError(error);
  }
}
