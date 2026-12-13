import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";

export type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  published: boolean;
  createdAt: string;
  publishedAt: string | null;
};

function toRow(row: {
  id: string;
  title: string;
  body: string;
  published: boolean;
  createdAt: Date;
  publishedAt: Date | null;
}): AnnouncementRow {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    published: row.published,
    createdAt: row.createdAt.toISOString(),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
  };
}

export async function listAnnouncements(
  collegeId: string,
  options: { publishedOnly?: boolean; limit?: number } = {},
): Promise<AnnouncementRow[]> {
  const rows = await prisma.announcement.findMany({
    where: { collegeId, ...(options.publishedOnly ? { published: true } : {}) },
    orderBy: [{ published: "desc" }, { createdAt: "desc" }],
    take: Math.min(Math.max(options.limit ?? 50, 1), 100),
  });
  return rows.map(toRow);
}

export async function createAnnouncement(
  collegeId: string,
  staffUserId: string,
  input: { title: string; body: string },
  publish: boolean,
): Promise<AnnouncementRow> {
  const row = await prisma.announcement.create({
    data: {
      collegeId,
      title: input.title,
      body: input.body,
      published: publish,
      createdBy: staffUserId,
      publishedAt: publish ? new Date() : null,
    },
  });

  await recordAudit({
    action: "college.announcement.created",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: row.id,
    detail: publish ? "published" : "draft",
  });

  return toRow(row);
}

export async function updateAnnouncement(
  collegeId: string,
  staffUserId: string,
  announcementId: string,
  input: { title?: string; body?: string; published?: boolean },
): Promise<AnnouncementRow> {
  const existing = await prisma.announcement.findFirst({
    where: { id: announcementId, collegeId },
    select: { id: true },
  });
  if (!existing) {
    throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "That announcement could not be found.");
  }

  const row = await prisma.announcement.update({
    where: { id: existing.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.body !== undefined ? { body: input.body } : {}),
      ...(input.published !== undefined
        ? {
            published: input.published,
            publishedAt: input.published ? new Date() : null,
          }
        : {}),
    },
  });

  await recordAudit({
    action: "college.announcement.updated",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: row.id,
    detail: input.published === undefined ? "edited" : input.published ? "published" : "hidden",
  });

  return toRow(row);
}

export async function deleteAnnouncement(
  collegeId: string,
  staffUserId: string,
  announcementId: string,
): Promise<{ deleted: true }> {
  const existing = await prisma.announcement.findFirst({
    where: { id: announcementId, collegeId },
    select: { id: true },
  });
  if (!existing) {
    throw new ApiError(404, "ANNOUNCEMENT_NOT_FOUND", "That announcement could not be found.");
  }

  await prisma.announcement.delete({ where: { id: existing.id } });
  await recordAudit({
    action: "college.announcement.deleted",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: existing.id,
  });

  return { deleted: true };
}
