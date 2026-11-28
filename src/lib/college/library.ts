import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { addDays, daysBetween, shortDate, startOfDay } from "@/lib/student/dates";
import type { BookInput, BookUpdateInput } from "@/lib/validation/college";

export const BOOK_PAGE_SIZE = 20;
const DEFAULT_LOAN_DAYS = 14;

export type LibraryStats = {
  titles: number;
  copies: number;
  available: number;
  outOfStock: number;
  overdue: number;
  onLoan: number;
};

export type CollegeBookRow = {
  id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  category: string | null;
  shelfLocation: string | null;
  subject: string | null;
  semester: number | null;
  totalCopies: number;
  availableCopies: number;
  status: "IN_STOCK" | "OUT_OF_STOCK";
  updatedAt: string;
};

function statusOf(available: number): CollegeBookRow["status"] {
  return available > 0 ? "IN_STOCK" : "OUT_OF_STOCK";
}

export async function getLibraryStats(collegeId: string): Promise<LibraryStats> {
  const today = startOfDay();
  const [titles, copies, outOfStock, overdue, onLoan] = await Promise.all([
    prisma.book.count({ where: { collegeId, deletedAt: null } }),
    prisma.book.aggregate({
      where: { collegeId, deletedAt: null },
      _sum: { totalCopies: true, availableCopies: true },
    }),
    prisma.book.count({ where: { collegeId, deletedAt: null, availableCopies: 0 } }),
    prisma.bookIssue.count({
      where: { book: { collegeId }, returnedAt: null, dueOn: { lt: today } },
    }),
    prisma.bookIssue.count({ where: { book: { collegeId }, returnedAt: null } }),
  ]);

  return {
    titles,
    copies: copies._sum.totalCopies ?? 0,
    available: copies._sum.availableCopies ?? 0,
    outOfStock,
    overdue,
    onLoan,
  };
}

export async function listCollegeBooks(
  collegeId: string,
  filters: {
    q?: string;
    category?: string;
    stock?: "IN_STOCK" | "OUT_OF_STOCK";
    subject?: string;
    semester?: number;
    page?: number;
  },
): Promise<{
  rows: CollegeBookRow[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  stats: LibraryStats;
  categories: string[];
}> {
  const page = filters.page ?? 1;
  const where: Prisma.BookWhereInput = { collegeId, deletedAt: null };

  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { author: { contains: filters.q, mode: "insensitive" } },
      { isbn: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  if (filters.category) where.category = { name: filters.category };
  if (filters.subject) where.subject = { equals: filters.subject, mode: "insensitive" };
  if (filters.semester) where.semester = filters.semester;
  if (filters.stock === "OUT_OF_STOCK") where.availableCopies = 0;
  if (filters.stock === "IN_STOCK") where.availableCopies = { gt: 0 };

  const [books, total, stats, categories] = await Promise.all([
    prisma.book.findMany({
      where,
      orderBy: { title: "asc" },
      skip: (page - 1) * BOOK_PAGE_SIZE,
      take: BOOK_PAGE_SIZE,
      include: { category: { select: { name: true } } },
    }),
    prisma.book.count({ where }),
    getLibraryStats(collegeId),
    prisma.bookCategory.findMany({
      where: { collegeId },
      orderBy: { name: "asc" },
      select: { name: true },
    }),
  ]);

  return {
    rows: books.map((book) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      category: book.category?.name ?? null,
      shelfLocation: book.shelfLocation,
      subject: book.subject,
      semester: book.semester,
      totalCopies: book.totalCopies,
      availableCopies: book.availableCopies,
      status: statusOf(book.availableCopies),
      updatedAt: book.updatedAt.toISOString(),
    })),
    total,
    page,
    pageSize: BOOK_PAGE_SIZE,
    hasMore: page * BOOK_PAGE_SIZE < total,
    stats,
    categories: categories.map((row) => row.name),
  };
}

async function categoryIdFor(collegeId: string, name: string | undefined): Promise<string | null> {
  if (!name) return null;
  const category = await prisma.bookCategory.upsert({
    where: { collegeId_name: { collegeId, name } },
    create: { collegeId, name },
    update: {},
    select: { id: true },
  });
  return category.id;
}

export async function createCollegeBook(
  collegeId: string,
  staffUserId: string,
  input: BookInput,
): Promise<CollegeBookRow> {
  const book = await prisma.book.create({
    data: {
      collegeId,
      categoryId: await categoryIdFor(collegeId, input.category),
      title: input.title,
      author: input.author ?? null,
      isbn: input.isbn ?? null,
      publisher: input.publisher ?? null,
      edition: input.edition ?? null,
      language: input.language ?? null,
      shelfLocation: input.shelfLocation ?? null,
      subject: input.subject ?? null,
      semester: input.semester ?? null,
      totalCopies: input.totalCopies,
      availableCopies: input.totalCopies,
    },
    include: { category: { select: { name: true } } },
  });

  await recordAudit({
    action: "college.library.book_created",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: book.id,
  });

  return {
    id: book.id,
    title: book.title,
    author: book.author,
    isbn: book.isbn,
    category: book.category?.name ?? null,
    shelfLocation: book.shelfLocation,
    subject: book.subject,
    semester: book.semester,
    totalCopies: book.totalCopies,
    availableCopies: book.availableCopies,
    status: statusOf(book.availableCopies),
    updatedAt: book.updatedAt.toISOString(),
  };
}

export async function updateCollegeBook(
  collegeId: string,
  staffUserId: string,
  bookId: string,
  input: BookUpdateInput,
): Promise<CollegeBookRow> {
  const book = await prisma.book.findFirst({
    where: { id: bookId, collegeId, deletedAt: null },
    include: { category: { select: { name: true } } },
  });
  if (!book) {
    throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your catalogue.");
  }

  // Available copies move with the total so the count can never exceed stock.
  let availableCopies = book.availableCopies;
  if (input.totalCopies !== undefined) {
    const delta = input.totalCopies - book.totalCopies;
    availableCopies = Math.min(input.totalCopies, Math.max(0, book.availableCopies + delta));
  }

  const updated = await prisma.book.update({
    where: { id: book.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.author !== undefined ? { author: input.author } : {}),
      ...(input.isbn !== undefined ? { isbn: input.isbn } : {}),
      ...(input.publisher !== undefined ? { publisher: input.publisher } : {}),
      ...(input.edition !== undefined ? { edition: input.edition } : {}),
      ...(input.language !== undefined ? { language: input.language } : {}),
      ...(input.shelfLocation !== undefined ? { shelfLocation: input.shelfLocation } : {}),
      ...(input.subject !== undefined ? { subject: input.subject } : {}),
      ...(input.semester !== undefined ? { semester: input.semester } : {}),
      ...(input.category !== undefined
        ? { categoryId: await categoryIdFor(collegeId, input.category) }
        : {}),
      ...(input.totalCopies !== undefined ? { totalCopies: input.totalCopies } : {}),
      availableCopies,
    },
    include: { category: { select: { name: true } } },
  });

  await recordAudit({
    action: "college.library.book_updated",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: book.id,
  });

  return {
    id: updated.id,
    title: updated.title,
    author: updated.author,
    isbn: updated.isbn,
    category: updated.category?.name ?? null,
    shelfLocation: updated.shelfLocation,
    subject: updated.subject,
    semester: updated.semester,
    totalCopies: updated.totalCopies,
    availableCopies: updated.availableCopies,
    status: statusOf(updated.availableCopies),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteCollegeBook(
  collegeId: string,
  staffUserId: string,
  bookId: string,
): Promise<{ deleted: true }> {
  const book = await prisma.book.findFirst({
    where: { id: bookId, collegeId, deletedAt: null },
    select: { id: true },
  });
  if (!book) {
    throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your catalogue.");
  }

  const active = await prisma.bookIssue.count({ where: { bookId: book.id, returnedAt: null } });
  if (active > 0) {
    throw new ApiError(
      409,
      "BOOK_ON_LOAN",
      "Collect the copies still on loan before removing this title.",
    );
  }

  // Soft delete keeps the issue history for reports.
  await prisma.book.update({ where: { id: book.id }, data: { deletedAt: new Date() } });
  await recordAudit({
    action: "college.library.book_deleted",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: book.id,
  });

  return { deleted: true };
}

export type IssuedBook = {
  issueId: string;
  bookId: string;
  title: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  dueOn: string;
  dueLabel: string;
  daysLeft: number;
};

export async function issueBookToStudent(
  collegeId: string,
  staffUserId: string,
  bookId: string,
  input: { rollNumber: string; days?: number },
): Promise<IssuedBook> {
  const student = await prisma.student.findFirst({
    where: { collegeId, rollNumber: input.rollNumber },
    select: { userId: true, fullName: true, rollNumber: true },
  });
  if (!student) {
    throw new ApiError(404, "STUDENT_NOT_FOUND", "No student with that Student ID is in your college.");
  }

  const book = await prisma.book.findFirst({
    where: { id: bookId, collegeId, deletedAt: null },
    select: { id: true, title: true },
  });
  if (!book) {
    throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your catalogue.");
  }

  const dueOn = addDays(startOfDay(), input.days ?? DEFAULT_LOAN_DAYS);

  const issue = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ available_copies: number; title: string }[]>`
      SELECT available_copies, title FROM books
      WHERE id = ${bookId} AND college_id = ${collegeId} AND deleted_at IS NULL
      FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your catalogue.");
    }
    if (Number(locked[0]?.available_copies ?? 0) <= 0) {
      throw new ApiError(409, "OUT_OF_STOCK", "Every copy of that book is already on loan.");
    }

    const already = await tx.bookIssue.findFirst({
      where: { bookId, studentId: student.userId, returnedAt: null },
      select: { id: true },
    });
    if (already) {
      throw new ApiError(409, "ALREADY_BORROWED", "That student already has this book.");
    }

    await tx.book.update({ where: { id: bookId }, data: { availableCopies: { decrement: 1 } } });
    return tx.bookIssue.create({
      data: { bookId, studentId: student.userId, dueOn, issuedBy: staffUserId },
      select: { id: true, dueOn: true },
    });
  });

  await Promise.all([
    prisma.notification.create({
      data: {
        userId: student.userId,
        kind: "LIBRARY",
        title: `Issued: ${book.title}`,
        body: `Return it by ${shortDate(issue.dueOn)} to avoid a fine.`,
        link: "/library",
      },
    }),
    recordAudit({
      action: "college.library.issued",
      outcome: "SUCCESS",
      actorId: staffUserId,
      target: bookId,
      detail: student.rollNumber,
    }),
  ]);

  const daysLeft = daysBetween(startOfDay(), issue.dueOn);

  return {
    issueId: issue.id,
    bookId,
    title: book.title,
    studentId: student.userId,
    studentName: student.fullName,
    rollNumber: student.rollNumber,
    dueOn: shortDate(issue.dueOn),
    dueLabel: shortDate(issue.dueOn),
    daysLeft,
  };
}


export async function returnIssuedBook(
  collegeId: string,
  staffUserId: string,
  issueId: string,
): Promise<{ returned: true }> {
  const issue = await prisma.bookIssue.findFirst({
    where: { id: issueId, book: { collegeId } },
    select: { id: true, bookId: true, studentId: true, returnedAt: true },
  });
  if (!issue) {
    throw new ApiError(404, "ISSUE_NOT_FOUND", "That loan could not be found.");
  }
  if (issue.returnedAt) {
    throw new ApiError(409, "ALREADY_RETURNED", "That book has already been returned.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM books WHERE id = ${issue.bookId} FOR UPDATE`;

    const claimed = await tx.bookIssue.updateMany({
      where: { id: issue.id, returnedAt: null },
      data: { returnedAt: new Date() },
    });
    if (claimed.count !== 1) {
      throw new ApiError(409, "ALREADY_RETURNED", "That book has already been returned.");
    }

    const [book, active] = await Promise.all([
      tx.book.findUnique({ where: { id: issue.bookId }, select: { totalCopies: true } }),
      tx.bookIssue.count({ where: { bookId: issue.bookId, returnedAt: null } }),
    ]);
    if (book) {
      await tx.book.update({
        where: { id: issue.bookId },
        data: {
          availableCopies: Math.max(0, Math.min(book.totalCopies, book.totalCopies - active)),
        },
      });
    }
  });

  await Promise.all([
    prisma.notification.create({
      data: {
        userId: issue.studentId,
        kind: "LIBRARY",
        title: "Library book returned",
        body: "The desk has checked your book back in.",
        link: "/library",
      },
    }),
    recordAudit({
      action: "college.library.returned",
      outcome: "SUCCESS",
      actorId: staffUserId,
      target: issue.bookId,
    }),
  ]);

  return { returned: true };
}

