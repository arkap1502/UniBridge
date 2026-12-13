import { handleApiError, jsonOk } from "@/lib/http";
import { getAuthContext } from "@/lib/auth/session";
import { getMfaStatus } from "@/lib/auth/mfa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Status for the security page. Never returns the secret. */
export async function GET() {
  try {
    const context = await getAuthContext();
    if (!context) return jsonOk({ signedIn: false });
    return jsonOk({ signedIn: true, ...(await getMfaStatus(context.user.id)) });
  } catch (error) {
    return handleApiError(error);
  }
}
