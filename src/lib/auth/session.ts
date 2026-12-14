import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { randomToken, sha256 } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

/** Only the college columns the shell and guards read, not the whole row. */
const COLLEGE_SELECT = {
  id: true,
  name: true,
  code: true,
  status: true,
  city: true,
} as const;

const SESSION_COOKIE = env.isProd ? "__Host-ub.sid" : "ub.sid";
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export type SessionMeta = { ip: string; userAgent: string | null };

export type CollegeSummary = {
  id: string;
  name: string;
  code: string | null;
  status: string;
  city: string | null;
};

export type AuthContext = {
  sessionId: string;
  /** When this session last passed a strong check (second factor or device). */
  verifiedAt: Date | null;
  user: {
    id: string;
    email: string;
    role: string;
    status: string;
    emailVerifiedAt: Date | null;
  };
  staff: { staffId: string; fullName: string; designation: string | null } | null;
  student: {
    rollNumber: string;
    fullName: string;
    department: string | null;
    course: string | null;
    graduationYear: number | null;
    domain: string | null;
    collegeApproved: boolean;
  } | null;
  college: CollegeSummary | null;
  /** Set when the account may sign in but cannot use platform features yet. */
  restrictedReason: "COLLEGE_APPROVAL" | "STUDENT_APPROVAL" | null;
};

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

/**
 * Creates a fresh server-side session. Only the SHA-256 hash of the token is
 * stored, so a database leak cannot be replayed as a live session.
 */
export async function createSession(
  userId: string,
  meta: SessionMeta,
  options: { verifiedAt?: Date } = {},
): Promise<void> {
  const token = randomToken(32);
  await prisma.session.create({
    data: {
      userId,
      tokenHash: sha256(token),
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 255) ?? null,
      expiresAt: new Date(Date.now() + ABSOLUTE_TIMEOUT_MS),
      verifiedAt: options.verifiedAt ?? null,
    },
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, cookieOptions(ABSOLUTE_TIMEOUT_MS / 1000));
}

/**
 * Removes the session tied to the cookie the browser sent. Called on login so
 * a session identifier is never reused across an authentication boundary.
 */
export async function dropPresentedSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
}

/** Records a fresh second-factor check on this session (step-up). */
export async function markSessionVerified(sessionId: string): Promise<void> {
  await prisma.session.update({
    where: { id: sessionId },
    data: { verifiedAt: new Date() },
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }
  store.delete(SESSION_COOKIE);
}

export async function destroyAllSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

function restrictedReasonFor(
  user: { role: string },
  student: { collegeApproved: boolean } | null,
  college: { status: string } | null,
): AuthContext["restrictedReason"] {
  if (college && college.status !== "ACTIVE") return "COLLEGE_APPROVAL";
  if (user.role === "STUDENT" && student && !student.collegeApproved) return "STUDENT_APPROVAL";
  return null;
}

export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
      verifiedAt: true,
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          deletedAt: true,
          staff: {
            select: {
              staffId: true,
              fullName: true,
              designation: true,
              college: { select: COLLEGE_SELECT },
            },
          },
          student: {
            select: {
              rollNumber: true,
              fullName: true,
              department: true,
              course: true,
              graduationYear: true,
              domain: true,
              collegeApproved: true,
              college: { select: COLLEGE_SELECT },
            },
          },
        },
      },
    },
  });
  if (!session) return null;

  const now = Date.now();
  const idleExpired = now - session.lastSeenAt.getTime() > IDLE_TIMEOUT_MS;
  const absoluteExpired = now > session.expiresAt.getTime();
  const { user } = session;

  if (idleExpired || absoluteExpired || user.deletedAt || ["SUSPENDED", "REJECTED"].includes(user.status)) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } });
  }

  const college = user.staff?.college ?? user.student?.college ?? null;

  return {
    sessionId: session.id,
    verifiedAt: session.verifiedAt,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
    },
    staff: user.staff
      ? {
          staffId: user.staff.staffId,
          fullName: user.staff.fullName,
          designation: user.staff.designation,
        }
      : null,
    student: user.student
      ? {
          rollNumber: user.student.rollNumber,
          fullName: user.student.fullName,
          department: user.student.department,
          course: user.student.course,
          graduationYear: user.student.graduationYear,
          domain: user.student.domain,
          collegeApproved: user.student.collegeApproved,
        }
      : null,
    college: college
      ? {
          id: college.id,
          name: college.name,
          code: college.code,
          status: college.status,
          city: college.city,
        }
      : null,
    restrictedReason: restrictedReasonFor(user, user.student, college),
  };
});
