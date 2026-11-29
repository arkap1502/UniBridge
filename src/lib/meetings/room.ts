import "server-only";

import { randomInt } from "node:crypto";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import type { MeetingSession } from "@/lib/meetings/access";
import type { MeetingCreateInput, SignalInput } from "@/lib/validation/meetings";

export type { MeetingSession };

/** A participant counts as present while their poll is this fresh. */
const PRESENCE_MS = 25_000;
/** Signalling rows are useless once both peers have read them. */
const SIGNAL_TTL_MS = 2 * 60_000;
const LIST_WINDOW_MS = 12 * 60 * 60_000;
const MAX_PARTICIPANTS = 20;

export type MeetingStatus = "SCHEDULED" | "LIVE" | "ENDED";

export type MeetingSummary = {
  id: string;
  code: string;
  title: string;
  hostName: string;
  isHost: boolean;
  status: MeetingStatus;
  participants: number;
  createdAt: string;
};

export type RoomParticipant = {
  userId: string;
  displayName: string;
  role: string;
  isSelf: boolean;
};

export type SignalRow = {
  seq: number;
  fromId: string;
  kind: string;
  payload: unknown;
};

const alphabet = "abcdefghijkmnpqrstuvwxyz"; // no i/l/o: easy to read aloud

function group(length: number): string {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");
}

function newRoomCode(): string {
  return `${group(3)}-${group(4)}-${group(3)}`;
}

function statusOf(meeting: { endedAt: Date | null; startedAt: Date | null }): MeetingStatus {
  if (meeting.endedAt) return "ENDED";
  if (meeting.startedAt) return "LIVE";
  return "SCHEDULED";
}

const ACTIVE_PARTICIPANT = {
  leftAt: null,
  lastSeenAt: { gte: new Date(Date.now() - PRESENCE_MS) },
} as const;

async function loadMeetingByCode(code: string, collegeId: string) {
  const meeting = await prisma.meeting.findFirst({ where: { code, collegeId } });
  if (!meeting) {
    throw new ApiError(404, "MEETING_NOT_FOUND", "That meeting does not exist or has ended.");
  }
  return meeting;
}

export async function listMeetings(session: MeetingSession): Promise<MeetingSummary[]> {
  const since = new Date(Date.now() - LIST_WINDOW_MS);
  const meetings = await prisma.meeting.findMany({
    where: { collegeId: session.collegeId, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      participants: {
        where: { leftAt: null, lastSeenAt: { gte: new Date(Date.now() - PRESENCE_MS) } },
        select: { userId: true },
      },
    },
  });

  return meetings.map((meeting) => ({
    id: meeting.id,
    code: meeting.code,
    title: meeting.title,
    hostName: meeting.hostName,
    isHost: meeting.hostId === session.userId,
    status: statusOf(meeting),
    participants: meeting.participants.length,
    createdAt: meeting.createdAt.toISOString(),
  }));
}

export async function createMeeting(
  session: MeetingSession,
  input: MeetingCreateInput,
): Promise<MeetingSummary> {
  let created: { id: string; code: string; title: string; hostName: string; hostId: string; startedAt: Date | null; endedAt: Date | null; createdAt: Date } | null = null;

  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    const code = newRoomCode();
    const clash = await prisma.meeting.findUnique({ where: { code }, select: { id: true } });
    if (clash) continue;
    created = await prisma.meeting.create({
      data: {
        collegeId: session.collegeId,
        code,
        title: input.title,
        hostId: session.userId,
        hostName: session.displayName,
      },
    });
  }

  if (!created) {
    throw new ApiError(503, "ROOM_CODE_BUSY", "Could not allocate a room link. Try again.");
  }

  await recordAudit({
    action: "meeting.created",
    outcome: "SUCCESS",
    actorId: session.userId,
    target: created.id,
  });

  return {
    id: created.id,
    code: created.code,
    title: created.title,
    hostName: created.hostName,
    isHost: true,
    status: statusOf(created),
    participants: 0,
    createdAt: created.createdAt.toISOString(),
  };
}

/** Room metadata for the meeting page; throws when it is not this college's. */
export async function getRoom(code: string, session: MeetingSession) {
  const meeting = await loadMeetingByCode(code.toLowerCase(), session.collegeId);
  return {
    id: meeting.id,
    code: meeting.code,
    title: meeting.title,
    hostName: meeting.hostName,
    hostId: meeting.hostId,
    isHost: meeting.hostId === session.userId,
    status: statusOf(meeting),
    displayName: session.displayName,
  };
}

/** Adds the caller to the room (idempotent) and marks the meeting as started. */
export async function joinRoom(code: string, session: MeetingSession) {
  const meeting = await loadMeetingByCode(code.toLowerCase(), session.collegeId);
  if (meeting.endedAt) {
    throw new ApiError(409, "MEETING_ENDED", "That meeting has ended.");
  }

  const present = await prisma.meetingParticipant.count({
    where: { meetingId: meeting.id, ...ACTIVE_PARTICIPANT },
  });
  if (present >= MAX_PARTICIPANTS) {
    throw new ApiError(409, "ROOM_FULL", `This room is full (${MAX_PARTICIPANTS} people).`);
  }

  const isHost = meeting.hostId === session.userId;
  await prisma.meetingParticipant.upsert({
    where: { meetingId_userId: { meetingId: meeting.id, userId: session.userId } },
    create: {
      meetingId: meeting.id,
      userId: session.userId,
      displayName: session.displayName,
      role: isHost ? "HOST" : "GUEST",
    },
    update: { displayName: session.displayName, leftAt: null, lastSeenAt: new Date() },
  });

  if (!meeting.startedAt) {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { startedAt: new Date() },
    });
  }

  return { id: meeting.id, code: meeting.code, title: meeting.title };
}

/**
 * Heartbeat plus signalling poll. Returns who is currently present and every
 * offer/answer/candidate addressed to the caller since `since`.
 */
export async function pollRoom(
  code: string,
  session: MeetingSession,
  since: number,
): Promise<{ participants: RoomParticipant[]; signals: SignalRow[]; cursor: number }> {
  const meeting = await loadMeetingByCode(code.toLowerCase(), session.collegeId);
  if (meeting.endedAt) {
    throw new ApiError(409, "MEETING_ENDED", "This meeting was ended.");
  }

  await prisma.meetingParticipant.updateMany({
    where: { meetingId: meeting.id, userId: session.userId, leftAt: null },
    data: { lastSeenAt: new Date() },
  });

  const [people, signals] = await Promise.all([
    prisma.meetingParticipant.findMany({
      where: { meetingId: meeting.id, ...ACTIVE_PARTICIPANT },
      orderBy: { joinedAt: "asc" },
      take: MAX_PARTICIPANTS,
      select: { userId: true, displayName: true, role: true },
    }),
    prisma.meetingSignal.findMany({
      where: { meetingId: meeting.id, toId: session.userId, seq: { gt: BigInt(since) } },
      orderBy: { seq: "asc" },
      take: 200,
      select: { seq: true, fromId: true, kind: true, payload: true },
    }),
  ]);

  // Old signalling rows are dead weight; prune them now and then.
  if (Math.random() < 0.05) {
    await prisma.meetingSignal.deleteMany({
      where: { meetingId: meeting.id, createdAt: { lt: new Date(Date.now() - SIGNAL_TTL_MS) } },
    });
  }

  const last = signals.at(-1);
  const cursor = last ? Number(last.seq) : since;

  return {
    participants: people.map((person) => ({
      userId: person.userId,
      displayName: person.displayName,
      role: person.role,
      isSelf: person.userId === session.userId,
    })),
    signals: signals.map((signal) => ({
      seq: Number(signal.seq),
      fromId: signal.fromId,
      kind: signal.kind,
      payload: signal.payload,
    })),
    cursor,
  };
}

export async function leaveRoom(code: string, session: MeetingSession) {
  const meeting = await loadMeetingByCode(code.toLowerCase(), session.collegeId);
  await prisma.meetingParticipant.updateMany({
    where: { meetingId: meeting.id, userId: session.userId, leftAt: null },
    data: { leftAt: new Date() },
  });
  return { left: true };
}

/** The host (or staff) hangs the room up for everyone. */
export async function endRoom(code: string, session: MeetingSession) {
  const meeting = await loadMeetingByCode(code.toLowerCase(), session.collegeId);
  if (meeting.hostId !== session.userId && !session.isStaff) {
    throw new ApiError(403, "NOT_HOST", "Only the host or a staff member can end this room.");
  }

  if (!meeting.endedAt) {
    await prisma.meeting.update({
      where: { id: meeting.id },
      data: { endedAt: new Date() },
    });
    await prisma.meetingParticipant.updateMany({
      where: { meetingId: meeting.id, leftAt: null },
      data: { leftAt: new Date() },
    });
    await recordAudit({
      action: "meeting.ended",
      outcome: "SUCCESS",
      actorId: session.userId,
      target: meeting.id,
    });
  }

  return { ended: true };
}

/** Queues one WebRTC signal for a peer in the same room. */
export async function sendSignal(
  code: string,
  session: MeetingSession,
  input: SignalInput,
): Promise<{ seq: number }> {
  if (input.toId === session.userId) {
    throw new ApiError(400, "SELF_SIGNAL", "Pick another participant.");
  }

  const meeting = await loadMeetingByCode(code.toLowerCase(), session.collegeId);
  const members = await prisma.meetingParticipant.findMany({
    where: {
      meetingId: meeting.id,
      userId: { in: [session.userId, input.toId] },
      leftAt: null,
    },
    select: { userId: true },
  });
  if (members.length < 2) {
    throw new ApiError(409, "NOT_IN_ROOM", "That participant is no longer in the room.");
  }

  const signal = await prisma.meetingSignal.create({
    data: {
      meetingId: meeting.id,
      fromId: session.userId,
      toId: input.toId,
      kind: input.kind,
      payload: (input.payload ?? Prisma.JsonNull) as Prisma.InputJsonValue,
    },
    select: { seq: true },
  });

  return { seq: Number(signal.seq) };
}
