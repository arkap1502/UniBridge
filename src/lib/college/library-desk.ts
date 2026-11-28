import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { addDays, shortDate, startOfDay } from "@/lib/student/dates";
import type { ResourceInput, ResourceUpdateInput } from "@/lib/validation/college";

const DEFAULT_LOAN_DAYS = 14;
const OPEN_RESERVATION_STATUSES = ["PENDING", "READY"] as const;

/* ------------------------------------------------------- holds and requests */

export type ReservationQueueRow = {
  id: string;
  bookId: string;
  title: string;
  author: string | null;
  studentId: string;
  studentName: string;
  rollNumber: string;
  status: "PENDING" | "READY";
  placedOn: string;
  note: string | null;
};

export async function listReservationQueue(collegeId: string): Promise<ReservationQueueRow[]> {
  const rows = await prisma.bookReservation.findMany({
    where: { book: { collegeId }, status: { in: [...OPEN_RESERVATION_STATUSES] } },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    take: 100,
    include: {
      book: { select: { id: true, title: true, author: true } },
      student: { select: { fullName: true, rollNumber: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    bookId: row.book.id,
    title: row.book.title,
    author: row.book.author,
    studentId: row.studentId,
    studentName: row.student.fullName,
    rollNumber: row.student.rollNumber,
    status: row.status === "READY" ? "READY" : "PENDING",
    placedOn: shortDate(row.createdAt),
    note: row.note,
  }));
}

export type ReservationActionResult = { id: string; status: string; issueId?: string };

export async function actOnReservation(
  collegeId: string,
  staffUserId: string,
  reservationId: string,
  action: "READY" | "FULFIL" | "CANCEL",
  note?: string,
): Promise<ReservationActionResult> {
  const reservation = await prisma.bookReservation.findFirst({
    where: { id: reservationId, book: { collegeId }, status: { in: [...OPEN_RESERVATION_STATUSES] } },
    include: { book: { select: { id: true, title: true } } },
  });
  if (!reservation) {
    throw new ApiError(404, "RESERVATION_NOT_FOUND", "That hold is no longer open.");
  }

  if (action === "READY") {
    await prisma.bookReservation.update({
      where: { id: reservation.id },
      data: { status: "READY", readyAt: new Date(), note: note ?? reservation.note },
    });
    await Promise.all([
      prisma.notification.create({
        data: {
          userId: reservation.studentId,
          kind: "LIBRARY",
          title: `Ready to collect: ${reservation.book.title}`,
          body: "The library desk is holding a copy for you. Collect it within 3 days.",
          link: "/library",
        },
      }),
      recordAudit({
        action: "college.library.reservation_ready",
        outcome: "SUCCESS",
        actorId: staffUserId,
        target: reservation.bookId,
      }),
    ]);
    return { id: reservation.id, status: "READY" };
  }

  if (action === "CANCEL") {
    await prisma.bookReservation.update({
      where: { id: reservation.id },
      data: { status: "CANCELLED", closedAt: new Date(), note: note ?? reservation.note },
    });
    await recordAudit({
      action: "college.library.reservation_cancelled",
      outcome: "SUCCESS",
      actorId: staffUserId,
      target: reservation.bookId,
    });
    return { id: reservation.id, status: "CANCELLED" };
  }

  // FULFIL: hand the held copy over as a normal loan through the locked stock path.
  const issue = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ available_copies: number }[]>`
      SELECT available_copies FROM books
      WHERE id = ${reservation.bookId} AND college_id = ${collegeId} AND deleted_at IS NULL
      FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new ApiError(404, "BOOK_NOT_FOUND", "That book is not in your catalogue.");
    }
    if (Number(locked[0]?.available_copies ?? 0) <= 0) {
      throw new ApiError(
        409,
        "OUT_OF_STOCK",
        "No copy has come back yet, so this hold cannot be issued.",
      );
    }

    await tx.book.update({
      where: { id: reservation.bookId },
      data: { availableCopies: { decrement: 1 } },
    });
    await tx.bookReservation.update({
      where: { id: reservation.id },
      data: { status: "FULFILLED", closedAt: new Date() },
    });
    return tx.bookIssue.create({
      data: {
        bookId: reservation.bookId,
        studentId: reservation.studentId,
        dueOn: addDays(startOfDay(), DEFAULT_LOAN_DAYS),
        issuedBy: staffUserId,
      },
      select: { id: true, dueOn: true },
    });
  });

  await Promise.all([
    prisma.notification.create({
      data: {
        userId: reservation.studentId,
        kind: "LIBRARY",
        title: `Issued: ${reservation.book.title}`,
        body: `Return it by ${shortDate(issue.dueOn)} to avoid a fine.`,
        link: "/library",
      },
    }),
    recordAudit({
      action: "college.library.reservation_fulfilled",
      outcome: "SUCCESS",
      actorId: staffUserId,
      target: reservation.bookId,
    }),
  ]);

  return { id: reservation.id, status: "FULFILLED", issueId: issue.id };
}

export type BookRequestQueueRow = {
  id: string;
  title: string;
  author: string | null;
  subject: string | null;
  semester: number | null;
  note: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  studentName: string;
  rollNumber: string;
  requestedOn: string;
};

export async function listBookRequests(collegeId: string): Promise<BookRequestQueueRow[]> {
  const rows = await prisma.bookRequest.findMany({
    where: { collegeId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
    include: { student: { select: { fullName: true, rollNumber: true } } },
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    author: row.author,
    subject: row.subject,
    semester: row.semester,
    note: row.note,
    status: row.status === "APPROVED" || row.status === "REJECTED" ? row.status : "PENDING",
    studentName: row.student.fullName,
    rollNumber: row.student.rollNumber,
    requestedOn: shortDate(row.createdAt),
  }));
}

export async function decideBookRequest(
  collegeId: string,
  staffUserId: string,
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  note?: string,
): Promise<{ id: string; status: string }> {
  const request = await prisma.bookRequest.findFirst({
    where: { id: requestId, collegeId, status: "PENDING" },
    select: { id: true, studentId: true, title: true },
  });
  if (!request) {
    throw new ApiError(404, "REQUEST_NOT_FOUND", "That request has already been handled.");
  }

  await prisma.bookRequest.update({
    where: { id: request.id },
    data: { status: decision, decidedBy: staffUserId, decidedAt: new Date() },
  });

  await Promise.all([
    prisma.notification.create({
      data: {
        userId: request.studentId,
        kind: "LIBRARY",
        title:
          decision === "APPROVED"
            ? `Added to the purchase list: ${request.title}`
            : `Book request declined: ${request.title}`,
        body: note ?? null,
        link: "/library",
      },
    }),
    recordAudit({
      action: `college.library.book_request_${decision.toLowerCase()}`,
      outcome: "SUCCESS",
      actorId: staffUserId,
      target: request.id,
    }),
  ]);

  return { id: request.id, status: decision };
}

/* -------------------------------------------------------- digital resources */

export type CollegeResourceRow = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  subject: string | null;
  semester: number | null;
  department: string | null;
  mimeType: string;
  sizeBytes: number | null;
  downloads: number;
  uploadedOn: string;
  /** Set when the desk published a public link; private keys stay server-side. */
  href: string | null;
};

type ResourceRecord = {
  id: string;
  title: string;
  description: string | null;
  type: string;
  subject: string | null;
  semester: number | null;
  department: string | null;
  mimeType: string;
  sizeBytes: number | null;
  downloads: number;
  storageKey: string;
  createdAt: Date;
};

function toResourceRow(row: ResourceRecord): CollegeResourceRow {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    subject: row.subject,
    semester: row.semester,
    department: row.department,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    downloads: row.downloads,
    uploadedOn: shortDate(row.createdAt),
    href: /^https:\/\//i.test(row.storageKey) ? row.storageKey : null,
  };
}

export async function listLibraryResources(
  collegeId: string,
  filters: { q?: string; type?: string; subject?: string; semester?: number } = {},
): Promise<CollegeResourceRow[]> {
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
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return rows.map(toResourceRow);
}

export async function createLibraryResource(
  collegeId: string,
  staffUserId: string,
  input: ResourceInput,
): Promise<CollegeResourceRow> {
  const resource = await prisma.libraryResource.create({
    data: {
      collegeId,
      title: input.title,
      description: input.description ?? null,
      type: input.type,
      subject: input.subject ?? null,
      semester: input.semester ?? null,
      department: input.department ?? null,
      storageKey: input.storageKey,
      mimeType: input.mimeType ?? "application/pdf",
      sizeBytes: input.sizeBytes ?? null,
      uploadedBy: staffUserId,
    },
  });

  await recordAudit({
    action: "college.library.resource_created",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: resource.id,
  });

  return toResourceRow(resource);
}

export async function updateLibraryResource(
  collegeId: string,
  staffUserId: string,
  resourceId: string,
  input: ResourceUpdateInput,
): Promise<CollegeResourceRow> {
  const existing = await prisma.libraryResource.findFirst({
    where: { id: resourceId, collegeId, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    throw new ApiError(404, "RESOURCE_NOT_FOUND", "That resource is no longer in the library.");
  }

  const updated = await prisma.libraryResource.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.subject !== undefined ? { subject: input.subject } : {}),
      ...(input.semester !== undefined ? { semester: input.semester } : {}),
      ...(input.department !== undefined ? { department: input.department } : {}),
      ...(input.storageKey !== undefined ? { storageKey: input.storageKey } : {}),
      ...(input.mimeType !== undefined ? { mimeType: input.mimeType } : {}),
      ...(input.sizeBytes !== undefined ? { sizeBytes: input.sizeBytes } : {}),
    },
  });

  await recordAudit({
    action: "college.library.resource_updated",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: updated.id,
  });

  return toResourceRow(updated);
}

export async function deleteLibraryResource(
  collegeId: string,
  staffUserId: string,
  resourceId: string,
): Promise<{ deleted: true }> {
  const existing = await prisma.libraryResource.findFirst({
    where: { id: resourceId, collegeId, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    throw new ApiError(404, "RESOURCE_NOT_FOUND", "That resource is no longer in the library.");
  }

  await prisma.libraryResource.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });
  await recordAudit({
    action: "college.library.resource_deleted",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: existing.id,
  });

  return { deleted: true };
}

/* ------------------------------------------------------ desk stats and nudges */

export type LibraryDeskStats = {
  onLoan: number;
  overdue: number;
  dueSoon: number;
  pendingReservations: number;
  readyReservations: number;
  pendingRequests: number;
  resources: number;
};

export async function getLibraryDeskStats(collegeId: string): Promise<LibraryDeskStats> {
  const today = startOfDay();
  const soon = addDays(today, 3);

  const [
    onLoan,
    overdue,
    dueSoon,
    pendingReservations,
    readyReservations,
    pendingRequests,
    resources,
  ] = await Promise.all([
    prisma.bookIssue.count({ where: { book: { collegeId }, returnedAt: null } }),
    prisma.bookIssue.count({
      where: { book: { collegeId }, returnedAt: null, dueOn: { lt: today } },
    }),
    prisma.bookIssue.count({
      where: { book: { collegeId }, returnedAt: null, dueOn: { gte: today, lte: soon } },
    }),
    prisma.bookReservation.count({ where: { book: { collegeId }, status: "PENDING" } }),
    prisma.bookReservation.count({ where: { book: { collegeId }, status: "READY" } }),
    prisma.bookRequest.count({ where: { collegeId, status: "PENDING" } }),
    prisma.libraryResource.count({ where: { collegeId, deletedAt: null } }),
  ]);

  return {
    onLoan,
    overdue,
    dueSoon,
    pendingReservations,
    readyReservations,
    pendingRequests,
    resources,
  };
}

/**
 * Sends due-date and overdue reminders for one college. A notification is only
 * written once per loan per day, so repeated clicks do not spam students.
 */
export async function sendDueReminders(
  collegeId: string,
  staffUserId: string,
): Promise<{ reminded: number; alreadySent: number }> {
  const today = startOfDay();
  const soon = addDays(today, 3);

  const loans = await prisma.bookIssue.findMany({
    where: { book: { collegeId }, returnedAt: null, dueOn: { lte: soon } },
    select: {
      id: true,
      studentId: true,
      dueOn: true,
      book: { select: { title: true } },
    },
    take: 500,
  });

  if (loans.length === 0) return { reminded: 0, alreadySent: 0 };

  const linkFor = (issueId: string) => `/library?issue=${issueId}`;
  const existing = await prisma.notification.findMany({
    where: {
      kind: "LIBRARY_DUE",
      createdAt: { gte: today },
      link: { in: loans.map((loan) => linkFor(loan.id)) },
    },
    select: { link: true },
  });
  const alreadyLinked = new Set(existing.map((row) => row.link));

  const pending = loans.filter((loan) => !alreadyLinked.has(linkFor(loan.id)));
  if (pending.length > 0) {
    await prisma.notification.createMany({
      data: pending.map((loan) => ({
        userId: loan.studentId,
        kind: "LIBRARY_DUE",
        title: loan.dueOn < today ? `Overdue: ${loan.book.title}` : `Due soon: ${loan.book.title}`,
        body:
          loan.dueOn < today
            ? `This book was due on ${shortDate(loan.dueOn)}. Return it to clear your account.`
            : `Return this book by ${shortDate(loan.dueOn)}.`,
        link: linkFor(loan.id),
      })),
    });
  }

  await recordAudit({
    action: "college.library.reminders_sent",
    outcome: "SUCCESS",
    actorId: staffUserId,
    detail: `${pending.length} sent`,
  });

  return { reminded: pending.length, alreadySent: loans.length - pending.length };
}
