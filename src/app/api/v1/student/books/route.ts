import type { NextRequest } from "next/server";

import { handleApiError, jsonOk, readQuery } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { borrowedBooks, searchBooks } from "@/lib/student/library";
import { bookQuerySchema } from "@/lib/validation/student";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireStudentSession("search");
    const filters = readQuery(request, bookQuerySchema);
    const [books, borrowed] = await Promise.all([
      searchBooks(session.collegeId, filters),
      borrowedBooks(session.userId),
    ]);
    return jsonOk({ books, borrowed, borrowLimit: 4 });
  } catch (error) {
    return handleApiError(error);
  }
}
