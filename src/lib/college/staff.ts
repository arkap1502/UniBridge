import "server-only";

import { env } from "@/lib/env";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { issueEmailToken } from "@/lib/auth/tokens";
import { randomToken } from "@/lib/crypto";
import { recordAudit } from "@/lib/auth/audit";
import { ApiError } from "@/lib/http";
import { sendPasswordResetEmail } from "@/lib/mailer";
import { securityAlert } from "@/lib/security-alerts";
import type { StaffInviteInput } from "@/lib/validation/college";

export type CollegeStaffRow = {
  userId: string;
  staffId: string;
  fullName: string;
  email: string;
  designation: string | null;
  role: string;
  lastLoginAt: string | null;
  emailVerified: boolean;
};

export type StaffBoard = {
  rows: CollegeStaffRow[];
  stats: { total: number; placement: number; admins: number; pendingInvites: number };
};

export async function listCollegeStaff(collegeId: string): Promise<StaffBoard> {
  const staff = await prisma.collegeStaff.findMany({
    where: { collegeId },
    orderBy: { fullName: "asc" },
    include: {
      user: { select: { email: true, role: true, lastLoginAt: true, emailVerifiedAt: true } },
    },
  });

  const rows: CollegeStaffRow[] = staff.map((member) => ({
    userId: member.userId,
    staffId: member.staffId,
    fullName: member.fullName,
    email: member.user.email,
    designation: member.designation,
    role: member.user.role,
    lastLoginAt: member.user.lastLoginAt?.toISOString() ?? null,
    emailVerified: member.user.emailVerifiedAt !== null,
  }));

  return {
    rows,
    stats: {
      total: rows.length,
      placement: rows.filter((row) => ["PLACEMENT", "COLLEGE_ADMIN"].includes(row.role)).length,
      admins: rows.filter((row) => row.role === "COLLEGE_ADMIN").length,
      pendingInvites: rows.filter((row) => row.lastLoginAt === null).length,
    },
  };
}

/**
 * Creates the staff account and emails a single-use password link. The address
 * is marked verified because the invite link is what proves it; until the link
 * is used the stored password hash belongs to a random value nobody knows.
 */
export async function inviteStaff(
  collegeId: string,
  staffUserId: string,
  input: StaffInviteInput,
): Promise<{ userId: string; email: string; role: string; devPasswordResetUrl: string | null }> {
  const [existingUser, duplicateStaffId] = await Promise.all([
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    prisma.collegeStaff.findUnique({
      where: { collegeId_staffId: { collegeId, staffId: input.staffId } },
      select: { userId: true },
    }),
  ]);

  if (existingUser) {
    throw new ApiError(409, "EMAIL_IN_USE", "An account with that email already exists.");
  }
  if (duplicateStaffId) {
    throw new ApiError(409, "STAFF_ID_IN_USE", "That Staff ID is already used at your college.");
  }

  const passwordHash = await hashPassword(randomToken(32));
  const now = new Date();

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: input.email,
        passwordHash,
        role: input.role,
        status: "ACTIVE",
        emailVerifiedAt: now,
      },
      select: { id: true },
    });
    await tx.collegeStaff.create({
      data: {
        userId: created.id,
        collegeId,
        staffId: input.staffId,
        fullName: input.fullName,
        designation: input.designation ?? null,
      },
    });
    return created;
  });

  const token = await issueEmailToken(user.id, "RESET_PASSWORD");
  const url = `${env.appUrl}/reset-password?token=${encodeURIComponent(token)}`;

  try {
    await sendPasswordResetEmail(input.email, url);
  } catch (error) {
    // No half-made account: remove the invite if the link cannot be delivered,
    // so the admin can retry with a clean state.
    await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
    console.error("[staff] invite email failed", error);
    throw new ApiError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "The invitation email could not be sent, so the account was not created. Try again.",
    );
  }

  await recordAudit({
    action: "college.staff.invited",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: user.id,
    detail: input.role,
  });

  return {
    userId: user.id,
    email: input.email,
    role: input.role,
    devPasswordResetUrl: env.devLinkPreview ? url : null,
  };
}

export async function updateStaffMember(
  collegeId: string,
  staffUserId: string,
  memberId: string,
  input: { role?: string; designation?: string },
): Promise<{ userId: string; updated: true }> {
  const member = await prisma.collegeStaff.findFirst({
    where: { userId: memberId, collegeId },
    include: { user: { select: { role: true } } },
  });
  if (!member) {
    throw new ApiError(404, "STAFF_NOT_FOUND", "That person is not on your college staff.");
  }

  // Never leave a college without an administrator.
  if (member.user.role === "COLLEGE_ADMIN" && input.role && input.role !== "COLLEGE_ADMIN") {
    const admins = await prisma.user.count({
      where: { role: "COLLEGE_ADMIN", staff: { collegeId } },
    });
    if (admins <= 1) {
      throw new ApiError(
        409,
        "LAST_ADMIN",
        "Add another college admin before changing this person's role.",
      );
    }
  }

  if (memberId === staffUserId && input.role && input.role !== member.user.role) {
    throw new ApiError(
      409,
      "SELF_ROLE_CHANGE",
      "Ask another admin to change your own role.",
    );
  }

  await prisma.$transaction([
    ...(input.role ? [prisma.user.update({ where: { id: member.userId }, data: { role: input.role } })] : []),
    ...(input.designation !== undefined
      ? [
          prisma.collegeStaff.update({
            where: { userId: member.userId },
            data: { designation: input.designation },
          }),
        ]
      : []),
  ]);

  await recordAudit({
    action: "college.staff.updated",
    outcome: "SUCCESS",
    actorId: staffUserId,
    target: member.userId,
    detail: [input.role, input.designation].filter(Boolean).join(",") || null,
  });
  if (input.role && input.role !== member.user.role) {
    await securityAlert(
      "college.staff.role_changed",
      `Account ${member.userId} moved from ${member.user.role} to ${input.role} by ${staffUserId}.`,
    );
  }

  return { userId: member.userId, updated: true };
}
