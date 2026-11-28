import type { NextRequest } from "next/server";

import { assertCsrf } from "@/lib/auth/csrf";
import { handleApiError, jsonOk, readJson, readQuery } from "@/lib/http";
import { LIBRARY_ROLES, requireCollegeSession } from "@/lib/college/access";
import { createCollegeBook, listCollegeBooks } from "@/lib/college/library";
import { bookSchema, collegeBookQuerySchema } from "@/lib/validation/college";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireCollegeSession();
    const filters = readQuery(request, collegeBookQuerySchema);
    return jsonOk(await listCollegeBooks(session.collegeId, filters));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await assertCsrf(request);
    const session = await requireCollegeSession("write", LIBRARY_ROLES);
    const input = await readJson(request, bookSchema);
    return jsonOk(await createCollegeBook(session.collegeId, session.userId, input), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
