import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { addDays, daysBetween, isoDate, shortDate, startOfDay } from "@/lib/student/dates";
import type { BookRequestInput } from "@/lib/validation/student";

export const BORROW_LIMIT = 4;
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
  filters: {
    q?: string;
    category?: string;
    subject?: string;
    semester?: number;
    availability?: "IN_STOCK" | "OUT_OF_STOCK";
  },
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
      ...(filters.subject ? { subject: { equals: filters.subject, mode: "insensitive" } } : {}),
      ...(filters.semester ? { semester: filters.semester } : {}),
      ...(filters.availability === "IN_STOCK" ? { availableCopies: { gt: 0 } } : {}),
      ...(filters.availability === "OUT_OF_STOCK" ? { availableCopies: 0 } : {}),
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

    const overdue = await tx.bookIssue.count({
      where: { studentId, returnedAt: null, dueOn: { lt: startOfDay() } },
    });
    if (overdue > 0) {
      throw new ApiError(
        409,
        "OVERDUE_ITEMS",
        `Return the ${overdue === 1 ? "book" : `${overdue} books`} past the due date before borrowing another.`,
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

/* ------------------------------------------------------------ self-service */

export type ReservationRow = {
  id: string;
  bookId: string;
  title: string;
  author: string | null;
  status: "PENDING" | "READY";
  placedOn: string;
  note: string | null;
};

export async function listReservations(studentId: string): Promise<ReservationRow[]> {
  const rows = await prisma.bookReservation.findMany({
    where: { studentId, status: { in: ["PENDING", "READY"] } },
    orderBy: { createdAt: "desc" },
    include: { book: { select: { id: true, title: true, author: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    bookId: row.book.id,
    title: row.book.title,
    author: row.book.author,
    status: row.status === "READY" ? "READY" : "PENDING",
    placedOn: shortDate(row.createdAt),
    note: row.note,
  }));
}

/** A hold only makes sense when every copy is out; in-stock titles are borrowed directly. */
export async function reserveBook(
  studentId: string,
  collegeId: string,
  bookId: string,
): Promise<ReservationRow> {
  const book = await prisma.book.findFirst({
    where: { id: bookId, collegeId, deletedAt: null },
    select: { id: true, title: true, author: true, availableCopies: true },
  });
  if (!book) {
    throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your college catalogue.");
  }
  if (book.availableCopies > 0) {
    throw new ApiError(409, "IN_STOCK", "A copy is on the shelf — borrow it now instead of reserving.");
  }

  const [held, activeCount] = await Promise.all([
    prisma.bookReservation.findFirst({
      where: { bookId, studentId, status: { in: ["PENDING", "READY"] } },
      select: { id: true },
    }),
    prisma.bookReservation.count({ where: { studentId, status: { in: ["PENDING", "READY"] } } }),
  ]);
  if (held) {
    throw new ApiError(409, "ALREADY_RESERVED", "You already have a hold on this title.");
  }
  if (activeCount >= BORROW_LIMIT) {
    throw new ApiError(409, "RESERVATION_LIMIT", `You can hold ${BORROW_LIMIT} titles at a time.`);
  }

  const reservation = await prisma.bookReservation.create({
    data: { bookId, studentId },
    select: { id: true, createdAt: true },
  });

  await recordAudit({
    action: "student.library.reserved",
    outcome: "SUCCESS",
    actorId: studentId,
    target: bookId,
  });

  return {
    id: reservation.id,
    bookId: book.id,
    title: book.title,
    author: book.author,
    status: "PENDING",
    placedOn: shortDate(reservation.createdAt),
    note: null,
  };
}

export async function cancelReservation(
  studentId: string,
  reservationId: string,
): Promise<{ cancelled: true }> {
  const claimed = await prisma.bookReservation.updateMany({
    where: { id: reservationId, studentId, status: { in: ["PENDING", "READY"] } },
    data: { status: "CANCELLED", closedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new ApiError(404, "RESERVATION_NOT_FOUND", "That hold is no longer open.");
  }
  await recordAudit({
    action: "student.library.reservation_cancelled",
    outcome: "SUCCESS",
    actorId: studentId,
    target: reservationId,
  });
  return { cancelled: true };
}

export type LoanHistoryRow = {
  issueId: string;
  title: string;
  author: string | null;
  issuedOn: string;
  dueOn: string;
  returnedOn: string | null;
  overdue: boolean;
};

export async function loanHistory(studentId: string): Promise<LoanHistoryRow[]> {
  const issues = await prisma.bookIssue.findMany({
    where: { studentId, returnedAt: { not: null } },
    orderBy: { issuedAt: "desc" },
    take: 50,
    include: { book: { select: { title: true, author: true } } },
  });

  return issues.map((issue) => ({
    issueId: issue.id,
    title: issue.book.title,
    author: issue.book.author,
    issuedOn: shortDate(issue.issuedAt),
    dueOn: shortDate(issue.dueOn),
    returnedOn: issue.returnedAt ? shortDate(issue.returnedAt) : null,
    overdue: Boolean(issue.returnedAt && issue.returnedAt > issue.dueOn),
  }));
}

export type BookRequestRow = {
  id: string;
  title: string;
  author: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedOn: string;
};

export async function requestBook(
  studentId: string,
  collegeId: string,
  input: BookRequestInput,
): Promise<BookRequestRow> {
  const duplicate = await prisma.bookRequest.findFirst({
    where: {
      studentId,
      collegeId,
      status: "PENDING",
      title: { equals: input.title, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new ApiError(409, "ALREADY_REQUESTED", "You already asked for this title.");
  }

  const request = await prisma.bookRequest.create({
    data: {
      collegeId,
      studentId,
      title: input.title,
      author: input.author ?? null,
      subject: input.subject ?? null,
      semester: input.semester ?? null,
      note: input.note ?? null,
    },
    select: { id: true, title: true, author: true, status: true, createdAt: true },
  });

  await recordAudit({
    action: "student.library.book_requested",
    outcome: "SUCCESS",
    actorId: studentId,
    target: request.id,
  });

  return {
    id: request.id,
    title: request.title,
    author: request.author,
    status: "PENDING",
    requestedOn: shortDate(request.createdAt),
  };
}

export async function myBookRequests(studentId: string): Promise<BookRequestRow[]> {
  const rows = await prisma.bookRequest.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, title: true, author: true, status: true, createdAt: true },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    author: row.author,
    status: row.status === "APPROVED" || row.status === "REJECTED" ? row.status : "PENDING",
    requestedOn: shortDate(row.createdAt),
  }));
}

export type ResourceRow = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  subject: string | null;
  semester: number | null;
  mimeType: string;
  sizeBytes: number | null;
  uploadedOn: string;
  /** Set when the desk published a public link; private keys stay server-side. */
  href: string | null;
};

/** Digital notes, question papers and journals for the student's own college. */
export async function searchResources(
  collegeId: string,
  filters: { q?: string; type?: string; subject?: string; semester?: number },
): Promise<ResourceRow[]> {
  const rows = await prisma.libraryResource.findMany({
    where: {
      collegeId,
      deletedAt: null,
      ...(filters.q
        ? {
            OR: [
              { title: { contains: filters.q, mode: "insensitive" } },
              { description: { contains: filters.q, mode: "insensitive" } },
              { subject: { contains: filters.q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(filters.type ? { type: filters.type } : {}),
      ...(filters.subject ? { subject: { equals: filters.subject, mode: "insensitive" } } : {}),
      ...(filters.semester ? { semester: filters.semester } : {}),
    },
    orderBy: [{ createdAt: "desc" }],
    take: 80,
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    subject: row.subject,
    semester: row.semester,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    uploadedOn: shortDate(row.createdAt),
    href: /^https:\/\//i.test(row.storageKey) ? row.storageKey : null,
  }));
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
