import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import type { BookImportInput, StockAdjustInput } from "@/lib/validation/college";

/* ----------------------------------------------------------- stock changes */

export type StockLogRow = {
  id: string;
  bookTitle: string;
  previousStock: number;
  newStock: number;
  changeQty: number;
  reason: string;
  note: string | null;
  actorId: string | null;
  createdAt: string;
};

/**
 * Changes the total copies of a book and records the movement in the same
 * transaction, so a stock level can never drift from its audit trail.
 */
export async function adjustBookStock(
  collegeId: string,
  staffUserId: string,
  bookId: string,
  input: StockAdjustInput,
): Promise<StockLogRow> {
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      { total_copies: number; available_copies: number; title: string }[]
    >`
      SELECT total_copies, available_copies, title FROM books
      WHERE id = ${bookId} AND college_id = ${collegeId} AND deleted_at IS NULL
      FOR UPDATE
    `;
    const book = locked[0];
    if (!book) {
      throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your catalogue.");
    }

    const previousStock = Number(book.total_copies);
    const newStock = previousStock + input.changeQty;
    if (newStock < 0) {
      throw new ApiError(409, "STOCK_INVALID", "Total copies cannot go below zero.");
    }

    const currentAvailable = Number(book.available_copies);
    const availableCopies = Math.min(newStock, Math.max(0, currentAvailable + input.changeQty));

    await tx.book.update({
      where: { id: bookId },
      data: { totalCopies: newStock, availableCopies },
    });

    return tx.bookStockLog.create({
      data: {
        collegeId,
        bookId,
        previousStock,
        newStock,
        changeQty: input.changeQty,
        reason: input.reason,
        note: input.note ?? null,
        actorId: staffUserId,
      },
      select: {
        id: true,
        previousStock: true,
        newStock: true,
        changeQty: true,
        reason: true,
        note: true,
        actorId: true,
        createdAt: true,
      },
    });
  });

  await recordAudit({
    action: "college.library.stock_adjusted",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: bookId,
    detail: `${input.reason} ${input.changeQty > 0 ? "+" : ""}${input.changeQty}`,
  });

  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: { title: true },
  });

  return {
    id: result.id,
    bookTitle: book?.title ?? "Book",
    previousStock: result.previousStock,
    newStock: result.newStock,
    changeQty: result.changeQty,
    reason: result.reason,
    note: result.note,
    actorId: result.actorId,
    createdAt: result.createdAt.toISOString(),
  };
}

export async function listStockLog(collegeId: string, limit = 50): Promise<StockLogRow[]> {
  const rows = await prisma.bookStockLog.findMany({
    where: { collegeId },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
    include: { book: { select: { title: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    bookTitle: row.book.title,
    previousStock: row.previousStock,
    newStock: row.newStock,
    changeQty: row.changeQty,
    reason: row.reason,
    note: row.note,
    actorId: row.actorId,
    createdAt: row.createdAt.toISOString(),
  }));
}

/* -------------------------------------------------------------- CSV import */

const HEADERS = [
  "title",
  "author",
  "isbn",
  "category",
  "shelf_location",
  "subject",
  "semester",
  "total_copies",
] as const;

const MAX_ROWS = 200;
const MAX_COPIES = 10_000;
const FORMULA = /^[=+\-@\t\r]/;

export type ImportCandidate = {
  row: number;
  title: string;
  author: string | null;
  isbn: string | null;
  category: string | null;
  shelfLocation: string | null;
  subject: string | null;
  semester: number | null;
  totalCopies: number;
};

export type ImportIssue = { row: number; message: string };

export type ImportPreview = {
  headers: string[];
  valid: ImportCandidate[];
  errors: ImportIssue[];
  duplicates: ImportIssue[];
};

/** Minimal RFC-4180 parser: quotes, doubled quotes and CRLF are handled. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((value) => value.trim().length > 0));
}

function clean(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

export async function previewBookImport(
  collegeId: string,
  input: BookImportInput,
): Promise<ImportPreview> {
  const table = parseCsv(input.csv);
  if (table.length === 0) {
    throw new ApiError(422, "EMPTY_CSV", "The file is empty.");
  }

  const header = table[0]!.map((cell) => cell.trim().toLowerCase());
  const missing = HEADERS.filter((key) => key !== "author" && !header.includes(key));
  if (missing.length > 0) {
    throw new ApiError(
      422,
      "CSV_HEADERS",
      `Missing columns: ${missing.join(", ")}. Required headers: ${HEADERS.join(", ")}.`,
    );
  }
  if (table.length - 1 > MAX_ROWS) {
    throw new ApiError(422, "CSV_TOO_MANY_ROWS", `Import at most ${MAX_ROWS} rows at a time.`);
  }

  const index = (key: string) => header.indexOf(key);
  const valid: ImportCandidate[] = [];
  const errors: ImportIssue[] = [];
  const duplicates: ImportIssue[] = [];
  const seen = new Set<string>();
  const candidatesForIsbn = new Set<string>();

  for (let rowIndex = 1; rowIndex < table.length; rowIndex += 1) {
    const cells = table[rowIndex]!;
    const rowNumber = rowIndex + 1;
    const raw = cells.map((cell) => cell ?? "");

    const formulaCell = raw.find((cell) => FORMULA.test(cell.trim()));
    if (formulaCell) {
      errors.push({
        row: rowNumber,
        message: "Cells that start with =, +, - or @ are blocked to stop CSV formula injection.",
      });
      continue;
    }

    const title = clean(cells[index("title")]);
    if (!title) {
      errors.push({ row: rowNumber, message: "Title is required." });
      continue;
    }

    const copiesRaw = clean(cells[index("total_copies")]);
    const copies = Number(copiesRaw ?? "");
    if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) {
      errors.push({ row: rowNumber, message: `Total copies must be a whole number from 1 to ${MAX_COPIES}.` });
      continue;
    }

    const semesterRaw = clean(cells[index("semester")]);
    let semester: number | null = null;
    if (semesterRaw) {
      const parsed = Number(semesterRaw);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 10) {
        errors.push({ row: rowNumber, message: "Semester must be a whole number from 1 to 10." });
        continue;
      }
      semester = parsed;
    }

    const isbn = clean(cells[index("isbn")]);
    if (isbn) {
      if (seen.has(isbn.toLowerCase())) {
        duplicates.push({ row: rowNumber, message: `ISBN ${isbn} appears more than once in the file.` });
        continue;
      }
      seen.add(isbn.toLowerCase());
      candidatesForIsbn.add(isbn);
    }

    valid.push({
      row: rowNumber,
      title: title.slice(0, 200),
      author: clean(cells[index("author")])?.slice(0, 120) ?? null,
      isbn: isbn?.slice(0, 20) ?? null,
      category: clean(cells[index("category")])?.slice(0, 60) ?? null,
      shelfLocation: clean(cells[index("shelf_location")])?.slice(0, 40) ?? null,
      subject: clean(cells[index("subject")])?.slice(0, 60) ?? null,
      semester,
      totalCopies: copies,
    });
  }

  if (candidatesForIsbn.size > 0) {
    const existing = await prisma.book.findMany({
      where: { collegeId, deletedAt: null, isbn: { in: [...candidatesForIsbn] } },
      select: { isbn: true },
    });
    const existingIsbn = new Set(existing.map((row) => (row.isbn ?? "").toLowerCase()));
    if (existingIsbn.size > 0) {
      for (const row of [...valid]) {
        if (row.isbn && existingIsbn.has(row.isbn.toLowerCase())) {
          duplicates.push({ row: row.row, message: `ISBN ${row.isbn} is already in the catalogue.` });
          valid.splice(valid.indexOf(row), 1);
        }
      }
    }
  }

  if (input.commit) {
    if (valid.length === 0) {
      throw new ApiError(422, "NOTHING_TO_IMPORT", "There are no valid rows to import.");
    }
    await importCandidates(collegeId, valid);
  }

  return { headers: header, valid, errors, duplicates };
}

async function importCandidates(collegeId: string, rows: ImportCandidate[]): Promise<void> {
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      let categoryId: string | null = null;
      if (row.category) {
        const category = await tx.bookCategory.upsert({
          where: { collegeId_name: { collegeId, name: row.category } },
          create: { collegeId, name: row.category },
          update: {},
          select: { id: true },
        });
        categoryId = category.id;
      }

      const book = await tx.book.create({
        data: {
          collegeId,
          categoryId,
          title: row.title,
          author: row.author,
          isbn: row.isbn,
          shelfLocation: row.shelfLocation,
          subject: row.subject,
          semester: row.semester,
          totalCopies: row.totalCopies,
          availableCopies: row.totalCopies,
        },
        select: { id: true },
      });

      await tx.bookStockLog.create({
        data: {
          collegeId,
          bookId: book.id,
          previousStock: 0,
          newStock: row.totalCopies,
          changeQty: row.totalCopies,
          reason: "IMPORTED",
          note: `CSV row ${row.row}`,
        },
      });
    }
  });

  await recordAudit({
    action: "college.library.csv_imported",
    outcome: "SUCCESS",
    target: collegeId,
    detail: `${rows.length} rows`,
  });
}

/* ----------------------------------------------------------------- reports */

export type ReportKind = "OUT_OF_STOCK" | "LOW_STOCK" | "OVERDUE" | "MOST_ISSUED";

export type ReportRow = {
  key: string;
  title: string;
  meta: string;
  value: number | string;
};

export async function getLibraryReport(
  collegeId: string,
  kind: ReportKind,
  q?: string,
): Promise<ReportRow[]> {
  const search = q
    ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { author: { contains: q, mode: "insensitive" as const } }] }
    : {};

  if (kind === "OUT_OF_STOCK" || kind === "LOW_STOCK") {
    const books = await prisma.book.findMany({
      where: {
        collegeId,
        deletedAt: null,
        availableCopies: kind === "OUT_OF_STOCK" ? 0 : { lte: 2 },
        ...search,
      },
      orderBy: [{ availableCopies: "asc" }, { title: "asc" }],
      take: 100,
      select: { id: true, title: true, author: true, availableCopies: true, totalCopies: true },
    });
    return books.map((book) => ({
      key: book.id,
      title: book.title,
      meta: book.author ?? "Unknown author",
      value: `${book.availableCopies} of ${book.totalCopies} free`,
    }));
  }

  if (kind === "OVERDUE") {
    const issues = await prisma.bookIssue.findMany({
      where: {
        book: { collegeId, deletedAt: null },
        returnedAt: null,
        dueOn: { lt: new Date() },
        ...(q
          ? {
              student: {
                OR: [
                  { fullName: { contains: q, mode: "insensitive" } },
                  { rollNumber: { contains: q, mode: "insensitive" } },
                ],
              },
            }
          : {}),
      },
      orderBy: { dueOn: "asc" },
      take: 100,
      select: {
        id: true,
        dueOn: true,
        book: { select: { title: true } },
        student: { select: { fullName: true, rollNumber: true } },
      },
    });
    const today = Date.now();
    return issues.map((issue) => ({
      key: issue.id,
      title: issue.book.title,
      meta: `${issue.student.fullName} · ${issue.student.rollNumber}`,
      value: `${Math.max(1, Math.ceil((today - issue.dueOn.getTime()) / 86_400_000))} days late`,
    }));
  }

  const grouped = await prisma.bookIssue.groupBy({
    by: ["bookId"],
    where: { book: { collegeId, deletedAt: null } },
    _count: { bookId: true },
    orderBy: { _count: { bookId: "desc" } },
    take: 100,
  });
  const books = await prisma.book.findMany({
    where: { id: { in: grouped.map((row) => row.bookId) }, ...search },
    select: { id: true, title: true, author: true },
  });
  const byId = new Map(books.map((book) => [book.id, book]));
  return grouped
    .filter((row) => byId.has(row.bookId))
    .map((row) => {
      const book = byId.get(row.bookId)!;
      return {
        key: row.bookId,
        title: book.title,
        meta: book.author ?? "Unknown author",
        value: `${row._count.bookId} loan${row._count.bookId === 1 ? "" : "s"}`,
      };
    });
}
