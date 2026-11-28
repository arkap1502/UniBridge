import "server-only";

import { randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import type { VideoCreateInput } from "@/lib/validation/college";

export type CollegeVideoRow = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  tag: string | null;
  level: string | null;
  durationSec: number | null;
  scanStatus: string;
  views: number;
  createdAt: string;
};

export type CollegeVideoLibrary = {
  rows: CollegeVideoRow[];
  courses: { id: string; title: string; department: string | null; videos: number }[];
  stats: { total: number; ready: number; scanning: number; totalViews: number };
};

export async function listCollegeVideos(collegeId: string): Promise<CollegeVideoLibrary> {
  const [videos, courses] = await Promise.all([
    prisma.video.findMany({
      where: { course: { collegeId } },
      orderBy: [{ course: { title: "asc" } }, { position: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: {
        course: { select: { id: true, title: true, tag: true, level: true } },
        _count: { select: { progress: true } },
      },
    }),
    prisma.course.findMany({
      where: { collegeId },
      orderBy: { title: "asc" },
      select: { id: true, title: true, department: true, _count: { select: { videos: true } } },
    }),
  ]);

  const rows: CollegeVideoRow[] = videos.map((video) => ({
    id: video.id,
    title: video.title,
    courseId: video.course.id,
    courseTitle: video.course.title,
    tag: video.course.tag,
    level: video.course.level,
    durationSec: video.durationSec,
    scanStatus: video.scanStatus,
    views: video._count.progress,
    createdAt: video.createdAt.toISOString(),
  }));

  return {
    rows,
    courses: courses.map((course) => ({
      id: course.id,
      title: course.title,
      department: course.department,
      videos: course._count.videos,
    })),
    stats: {
      total: rows.length,
      ready: rows.filter((row) => row.scanStatus === "CLEAN").length,
      scanning: rows.filter((row) => row.scanStatus !== "CLEAN").length,
      totalViews: rows.reduce((sum, row) => sum + row.views, 0),
    },
  };
}

export async function createCollegeVideo(
  collegeId: string,
  staffUserId: string,
  input: VideoCreateInput,
): Promise<CollegeVideoRow> {
  let courseId = input.courseId;

  if (courseId) {
    const course = await prisma.course.findFirst({
      where: { id: courseId, collegeId },
      select: { id: true },
    });
    if (!course) {
      throw new ApiError(404, "COURSE_NOT_FOUND", "That course is not in your college.");
    }
  } else {
    const title = input.courseTitle;
    if (!title) {
      throw new ApiError(422, "COURSE_REQUIRED", "Choose a course or name a new one.");
    }
    const existing = await prisma.course.findFirst({
      where: { collegeId, title },
      select: { id: true },
    });
    courseId =
      existing?.id ??
      (
        await prisma.course.create({
          data: {
            collegeId,
            title,
            department: input.department ?? null,
            domain: input.domain ?? null,
            tag: input.tag ?? null,
            createdBy: staffUserId,
          },
          select: { id: true },
        })
      ).id;
  }

  const position = await prisma.video.count({ where: { courseId } });
  const video = await prisma.video.create({
    data: {
      courseId,
      title: input.title,
      // The upload job replaces this key once the file exists in object storage.
      storageKey: input.storageKey ?? `college/${collegeId}/videos/${randomUUID()}.mp4`,
      mimeType: input.mimeType ?? "video/mp4",
      durationSec: input.durationSec ?? null,
      position,
      uploadedBy: staffUserId,
    },
    include: { course: { select: { id: true, title: true, tag: true, level: true } } },
  });

  await recordAudit({
    action: "college.video.created",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: video.id,
  });

  return {
    id: video.id,
    title: video.title,
    courseId: video.course.id,
    courseTitle: video.course.title,
    tag: video.course.tag,
    level: video.course.level,
    durationSec: video.durationSec,
    scanStatus: video.scanStatus,
    views: 0,
    createdAt: video.createdAt.toISOString(),
  };
}

export async function updateCollegeVideo(
  collegeId: string,
  staffUserId: string,
  videoId: string,
  input: { title?: string; durationSec?: number; position?: number },
): Promise<{ id: string; updated: true }> {
  const video = await prisma.video.findFirst({
    where: { id: videoId, course: { collegeId } },
    select: { id: true },
  });
  if (!video) {
    throw new ApiError(404, "VIDEO_NOT_FOUND", "That video is not in your college.");
  }

  await prisma.video.update({
    where: { id: video.id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.durationSec !== undefined ? { durationSec: input.durationSec } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
    },
  });
  await recordAudit({
    action: "college.video.updated",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: video.id,
  });

  return { id: video.id, updated: true };
}

export async function deleteCollegeVideo(
  collegeId: string,
  staffUserId: string,
  videoId: string,
): Promise<{ deleted: true }> {
  const video = await prisma.video.findFirst({
    where: { id: videoId, course: { collegeId } },
    select: { id: true },
  });
  if (!video) {
    throw new ApiError(404, "VIDEO_NOT_FOUND", "That video is not in your college.");
  }

  await prisma.video.delete({ where: { id: video.id } });
  await recordAudit({
    action: "college.video.deleted",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: video.id,
  });

  return { deleted: true };
}
