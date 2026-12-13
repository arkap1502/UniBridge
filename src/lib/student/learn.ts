import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import type { VideoProgressInput } from "@/lib/validation/student";

export type CourseListItem = {
  id: string;
  title: string;
  description: string | null;
  tag: string | null;
  level: string | null;
  department: string | null;
  lessons: number;
  totalMinutes: number;
  progress: number;
  completedLessons: number;
  nextVideo: { id: string; title: string } | null;
};

export type CourseDetail = CourseListItem & {
  videos: {
    id: string;
    title: string;
    position: number;
    durationSec: number | null;
    secondsWatched: number;
    completed: boolean;
    percent: number;
  }[];
};

type CourseRow = {
  id: string;
  title: string;
  description: string | null;
  tag: string | null;
  level: string | null;
  department: string | null;
  videos: {
    id: string;
    title: string;
    position: number;
    durationSec: number | null;
    progress: { secondsWatched: number; completed: boolean }[];
  }[];
};

function summarise(course: CourseRow): CourseListItem {
  const lessons = course.videos.length;
  const completedLessons = course.videos.filter((video) => video.progress[0]?.completed).length;
  const next = course.videos.find((video) => !video.progress[0]?.completed) ?? null;
  const totalMinutes = Math.round(
    course.videos.reduce((sum, video) => sum + (video.durationSec ?? 0), 0) / 60,
  );

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    tag: course.tag,
    level: course.level,
    department: course.department,
    lessons,
    totalMinutes,
    progress: lessons > 0 ? Math.round((completedLessons / lessons) * 100) : 0,
    completedLessons,
    nextVideo: next ? { id: next.id, title: next.title } : null,
  };
}

/** Courses of the student's own college, with this student's progress. */
export async function listCourses(userId: string, collegeId: string): Promise<CourseListItem[]> {
  const courses = await prisma.course.findMany({
    where: { collegeId },
    orderBy: { createdAt: "asc" },
    include: {
      videos: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          durationSec: true,
          progress: { where: { studentId: userId }, select: { secondsWatched: true, completed: true } },
        },
      },
    },
  });

  return courses.map(summarise);
}

export async function getCourse(
  userId: string,
  collegeId: string,
  courseId: string,
): Promise<CourseDetail> {
  const course = await prisma.course.findFirst({
    where: { id: courseId, collegeId },
    include: {
      videos: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          durationSec: true,
          progress: { where: { studentId: userId }, select: { secondsWatched: true, completed: true } },
        },
      },
    },
  });
  if (!course) {
    throw new ApiError(404, "COURSE_NOT_FOUND", "That course could not be found.");
  }

  const summary = summarise(course);
  return {
    ...summary,
    videos: course.videos.map((video) => {
      const progress = video.progress[0];
      const secondsWatched = progress?.secondsWatched ?? 0;
      const duration = video.durationSec ?? 0;
      return {
        id: video.id,
        title: video.title,
        position: video.position,
        durationSec: video.durationSec,
        secondsWatched,
        completed: progress?.completed ?? false,
        percent: duration > 0 ? Math.min(100, Math.round((secondsWatched / duration) * 100)) : 0,
      };
    }),
  };
}

export type StudyVideo = {
  id: string;
  title: string;
  position: number;
  durationSec: number | null;
  secondsWatched: number;
  completed: boolean;
  percent: number;
  scanStatus: string;
  /** Only public https links are sent to the browser; private keys stay server-side. */
  playableUrl: string | null;
};

export type StudyCourse = CourseListItem & {
  videos: StudyVideo[];
};

/** Course detail for the student player, with private storage keys filtered out. */
export async function getCourseForStudy(
  userId: string,
  collegeId: string,
  courseId: string,
): Promise<StudyCourse> {
  const course = await prisma.course.findFirst({
    where: { id: courseId, collegeId },
    include: {
      videos: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          title: true,
          position: true,
          durationSec: true,
          storageKey: true,
          scanStatus: true,
          progress: { where: { studentId: userId }, select: { secondsWatched: true, completed: true } },
        },
      },
    },
  });
  if (!course) {
    throw new ApiError(404, "COURSE_NOT_FOUND", "That course could not be found.");
  }

  const summary = summarise(course);
  return {
    ...summary,
    videos: course.videos.map((video) => {
      const progress = video.progress[0];
      const secondsWatched = progress?.secondsWatched ?? 0;
      const duration = video.durationSec ?? 0;
      return {
        id: video.id,
        title: video.title,
        position: video.position,
        durationSec: video.durationSec,
        secondsWatched,
        completed: progress?.completed ?? false,
        percent: duration > 0 ? Math.min(100, Math.round((secondsWatched / duration) * 100)) : 0,
        scanStatus: video.scanStatus,
        playableUrl: /^https:\/\/[^\s]+$/i.test(video.storageKey) ? video.storageKey : null,
      };
    }),
  };
}

/** Saves watch position; a video counts as complete at 95% or when told so. */
export async function saveVideoProgress(
  userId: string,
  collegeId: string,
  videoId: string,
  input: VideoProgressInput,
): Promise<{ videoId: string; secondsWatched: number; completed: boolean; percent: number }> {
  const video = await prisma.video.findFirst({
    where: { id: videoId, course: { collegeId } },
    select: { id: true, durationSec: true },
  });
  if (!video) {
    throw new ApiError(404, "VIDEO_NOT_FOUND", "That lesson could not be found.");
  }

  const duration = video.durationSec ?? 0;
  const secondsWatched = duration > 0 ? Math.min(input.secondsWatched, duration) : input.secondsWatched;
  const completed =
    input.completed ?? (duration > 0 ? secondsWatched / duration >= 0.95 : secondsWatched > 0);

  await prisma.videoProgress.upsert({
    where: { studentId_videoId: { studentId: userId, videoId } },
    create: { studentId: userId, videoId, secondsWatched, completed },
    update: { secondsWatched, completed },
  });

  return {
    videoId,
    secondsWatched,
    completed,
    percent: duration > 0 ? Math.min(100, Math.round((secondsWatched / duration) * 100)) : 0,
  };
}

