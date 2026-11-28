import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import {
  BORROW_LIMIT,
  borrowedBooks,
  listReservations,
  loanHistory,
  myBookRequests,
} from "@/lib/student/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One round trip for the loans screen: current loans, open holds, history and requests. */
export async function GET() {
  try {
    const session = await requireStudentSession();
    const [current, reservations, history, requests] = await Promise.all([
      borrowedBooks(session.userId),
      listReservations(session.userId),
      loanHistory(session.userId),
      myBookRequests(session.userId),
    ]);
    return jsonOk({ current, reservations, history, requests, borrowLimit: BORROW_LIMIT });
  } catch (error) {
    return handleApiError(error);
  }
}
