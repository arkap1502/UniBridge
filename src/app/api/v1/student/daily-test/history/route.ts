import type { NextRequest } from "next/server";
import { z } from "zod";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { getTestHistory } from "@/lib/student/progress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireStudentSession();
    const { limit } = readQuery(request, querySchema);
    return jsonOk(await getTestHistory(session.userId, limit ?? 10));
  } catch (error) {
    return handleApiError(error);
  }
}
