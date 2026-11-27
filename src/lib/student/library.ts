import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { addDays, daysBetween, isoDate, shortDate, startOfDay } from "@/lib/student/dates";

const BORROW_LIMIT = 4;
const LOAN_DAYS = 14;

export type BookRow = {
  id: string;
  title: string;
  author: string | null;
  category: string | null;
  shelf: string | null;
  totalCopies: number;
  availableCopies: number;
  status: "IN_STOCK" | "OUT_OF_STOCK";
};

export type BorrowedBook = {
  issueId: string;
  bookId: string;
  title: string;
  author: string | null;
  dueOn: string;
  dueLabel: string;
  daysLeft: number;
  overdue: boolean;
};

function statusOf(availableCopies: number): BookRow["status"] {
  return availableCopies > 0 ? "IN_STOCK" : "OUT_OF_STOCK";
}

/** Catalogue search limited to the student's own college. */
export async function searchBooks(
  collegeId: string,
  filters: { q?: string; category?: string },
): Promise<BookRow[]> {
  const books = await prisma.book.findMany({
    where: {
      collegeId,
      deletedAt: null,
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: "insensitive" } },
              { author: { contains: filters.q, mode: "insensitive" } },
              { isbn: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(filters.category ? { category: { name: filters.category } } : {}),
    },
    orderBy: [{ title: "asc" }],
    take: 60,
    include: { category: { select: { name: true } } },
  });

  return books.map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    category: book.category?.name ?? null,
    shelf: book.shelfLocation,
    totalCopies: book.totalCopies,
    availableCopies: book.availableCopies,
    status: statusOf(book.availableCopies),
  }));
}

export async function borrowedBooks(studentId: string): Promise<BorrowedBook[]> {
  const issues = await prisma.bookIssue.findMany({
    where: { studentId, returnedAt: null },
    orderBy: { dueOn: "asc" },
    include: { book: { select: { id: true, title: true, author: true } } },
  });

  const today = startOfDay();
  return issues.map((issue) => {
    const daysLeft = daysBetween(today, issue.dueOn);
    return {
      issueId: issue.id,
      bookId: issue.book.id,
      title: issue.book.title,
      author: issue.book.author,
      dueOn: isoDate(issue.dueOn),
      dueLabel: shortDate(issue.dueOn),
      daysLeft,
      overdue: daysLeft < 0,
    };
  });
}

/**
 * Issues a copy when one is free: the stock decrement and the issue record
 * commit together, so copies can never go negative.
 */
export async function borrowBook(
  studentId: string,
  collegeId: string,
  bookId: string,
): Promise<BorrowedBook> {
  const due = addDays(startOfDay(), LOAN_DAYS);

  const issue = await prisma.$transaction(async (tx) => {
    // Lock the copy row first: two borrowers must not both take the last one.
    const locked = await tx.$queryRaw<{ available_copies: number }[]>`
      SELECT available_copies FROM books
      WHERE id = ${bookId} AND college_id = ${collegeId} AND deleted_at IS NULL
      FOR UPDATE
    `;
    const available = Number(locked[0]?.available_copies ?? 0);
    if (locked.length === 0) {
      throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your college catalogue.");
    }
    if (available <= 0) {
      throw new ApiError(409, "OUT_OF_STOCK", "Every copy of that book is out at the moment.");
    }

    const [alreadyHeld, activeCount] = await Promise.all([
      tx.bookIssue.findFirst({ where: { studentId, bookId, returnedAt: null }, select: { id: true } }),
      tx.bookIssue.count({ where: { studentId, returnedAt: null } }),
    ]);
    if (alreadyHeld) {
      throw new ApiError(409, "ALREADY_BORROWED", "You already have a copy of this book.");
    }
    if (activeCount >= BORROW_LIMIT) {
      throw new ApiError(
        409,
        "BORROW_LIMIT",
        `You can hold ${BORROW_LIMIT} books at a time. Return one to borrow another.`,
      );
    }

    await tx.book.update({
      where: { id: bookId },
      data: { availableCopies: { decrement: 1 } },
    });

    return tx.bookIssue.create({
      data: { bookId, studentId, dueOn: due },
      include: { book: { select: { id: true, title: true, author: true } } },
    });
  });

  await recordAudit({
    action: "student.library.borrowed",
    outcome: "SUCCESS",
    actorId: studentId,
    target: bookId,
  });

  const daysLeft = daysBetween(startOfDay(), issue.dueOn);
  return {
    issueId: issue.id,
    bookId: issue.book.id,
    title: issue.book.title,
    author: issue.book.author,
    dueOn: isoDate(issue.dueOn),
    dueLabel: shortDate(issue.dueOn),
    daysLeft,
    overdue: daysLeft < 0,
  };
}

export async function returnBook(studentId: string, bookId: string): Promise<{ returned: true }> {
  await prisma.$transaction(async (tx) => {
    const issue = await tx.bookIssue.findFirst({
      where: { studentId, bookId, returnedAt: null },
      select: { id: true, bookId: true },
    });
    if (!issue) {
      throw new ApiError(404, "NOT_BORROWED", "You do not have that book on loan.");
    }

    await tx.$queryRaw`SELECT id FROM books WHERE id = ${issue.bookId} FOR UPDATE`;

    // Conditional claim: a double-click can only return the copy once.
    const claimed = await tx.bookIssue.updateMany({
      where: { id: issue.id, returnedAt: null },
      data: { returnedAt: new Date() },
    });
    if (claimed.count !== 1) {
      throw new ApiError(409, "ALREADY_RETURNED", "That book has already been returned.");
    }

    // Recount inside the lock so the available count stays exact and capped.
    const [book, active] = await Promise.all([
      tx.book.findUnique({ where: { id: issue.bookId }, select: { totalCopies: true } }),
      tx.bookIssue.count({ where: { bookId: issue.bookId, returnedAt: null } }),
    ]);
    if (book) {
      await tx.book.update({
        where: { id: issue.bookId },
        data: { availableCopies: Math.max(0, Math.min(book.totalCopies, book.totalCopies - active)) },
      });
    }
  });

  await recordAudit({
    action: "student.library.returned",
    outcome: "SUCCESS",
    actorId: studentId,
    target: bookId,
  });

  return { returned: true };
}
