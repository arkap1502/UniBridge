import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { env } from "@/lib/env";
import { randomToken, sha256 } from "@/lib/crypto";
import { hashPassword, checkPasswordPolicy, isBreachedPassword } from "@/lib/auth/password";
import { recordAudit } from "@/lib/auth/audit";
import { securityAlert } from "@/lib/security-alerts";
import { sendAdminInviteEmail } from "@/lib/mailer";
import { isSuperAdmin, SUPER_ADMIN_ROLE, COLLEGE_ADMIN_ROLE } from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";
import type { AdminInviteAcceptInput, AdminInviteInput } from "@/lib/validation/admin";

const INVITE_TTL_MS = 72 * 60 * 60 * 1000;

export type AdminPersonRow = {
  userId: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  collegeId: string | null;
  collegeName: string | null;
  staffId: string | null;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
};

export type AdminInviteRow = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  collegeName: string | null;
  expiresAt: string;
  createdAt: string;
  invitedByEmail: string | null;
};

export type AdministratorBoard = {
  superAdmins: AdminPersonRow[];
  collegeAdmins: AdminPersonRow[];
  invites: AdminInviteRow[];
};

function targetCollege(session: AdminSession, inputCollegeId: string | undefined): string | null {
  if (isSuperAdmin(session.role)) return inputCollegeId ?? null;
  if (!session.collegeId) {
    throw new ApiError(403, "ADMIN_ONLY", "This account has no college.");
  }
  if (inputCollegeId && inputCollegeId !== session.collegeId) {
    throw new ApiError(403, "NOT_ALLOWED", "You can only invite administrators to your own college.");
  }
  return session.collegeId;
}

export async function listAdministrators(session: AdminSession): Promise<AdministratorBoard> {
  const collegeFilter = isSuperAdmin(session.role)
    ? {}
    : { staff: { collegeId: session.collegeId ?? "00000000-0000-0000-0000-000000000000" } };

  const [admins, invites] = await Promise.all([
    prisma.user.findMany({
      where: {
        deletedAt: null,
        role: { in: [SUPER_ADMIN_ROLE, COLLEGE_ADMIN_ROLE] },
        ...collegeFilter,
      },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      take: 200,
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        totpEnabledAt: true,
        lastLoginAt: true,
        staff: {
          select: {
            staffId: true,
            fullName: true,
            collegeId: true,
            college: { select: { name: true } },
          },
        },
      },
    }),
    prisma.adminInvite.findMany({
      where: {
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
        ...(isSuperAdmin(session.role)
          ? {}
          : { collegeId: session.collegeId ?? "00000000-0000-0000-0000-000000000000" }),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        collegeId: true,
        expiresAt: true,
        createdAt: true,
        invitedBy: true,
      },
    }),
  ]);

  const inviterIds = [...new Set(invites.map((row) => row.invitedBy).filter(Boolean))] as string[];
  const inviters =
    inviterIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: inviterIds } },
          select: { id: true, email: true },
        })
      : [];
  const inviterEmail = new Map(inviters.map((row) => [row.id, row.email]));

  const collegeIds = [...new Set(invites.map((row) => row.collegeId).filter(Boolean))] as string[];
  const colleges =
    collegeIds.length > 0
      ? await prisma.college.findMany({
          where: { id: { in: collegeIds } },
          select: { id: true, name: true },
        })
      : [];
  const collegeName = new Map(colleges.map((row) => [row.id, row.name]));

  const mapped: AdminPersonRow[] = admins.map((admin) => ({
    userId: admin.id,
    email: admin.email,
    fullName: admin.staff?.fullName ?? admin.email,
    role: admin.role,
    status: admin.status,
    collegeId: admin.staff?.collegeId ?? null,
    collegeName: admin.staff?.college.name ?? null,
    staffId: admin.staff?.staffId ?? null,
    mfaEnabled: admin.totpEnabledAt !== null,
    lastLoginAt: admin.lastLoginAt?.toISOString() ?? null,
  }));

  return {
    superAdmins: mapped.filter((row) => row.role === SUPER_ADMIN_ROLE),
    collegeAdmins: mapped.filter((row) => row.role === COLLEGE_ADMIN_ROLE),
    invites: invites.map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.fullName,
      role: row.role,
      collegeName: row.collegeId ? (collegeName.get(row.collegeId) ?? null) : null,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      invitedByEmail: row.invitedBy ? (inviterEmail.get(row.invitedBy) ?? null) : null,
    })),
  };
}

/**
 * Invites an administrator. No account exists until the link is used, so an
 * unused invitation cannot be signed into and no password is ever emailed.
 */
export async function inviteAdministrator(
  session: AdminSession,
  input: AdminInviteInput,
): Promise<{ inviteId: string; devInviteUrl: string | null }> {
  if (input.role === SUPER_ADMIN_ROLE && !isSuperAdmin(session.role)) {
    throw new ApiError(403, "PLATFORM_ONLY", "Only a super admin can invite a super admin.");
  }

  const collegeId =
    input.role === COLLEGE_ADMIN_ROLE ? targetCollege(session, input.collegeId) : null;
  if (input.role === COLLEGE_ADMIN_ROLE && !collegeId) {
    throw new ApiError(422, "COLLEGE_REQUIRED", "Choose the college for this administrator.");
  }

  if (collegeId) {
    const college = await prisma.college.findUnique({
      where: { id: collegeId },
      select: { id: true, status: true },
    });
    if (!college) throw new ApiError(404, "COLLEGE_NOT_FOUND", "That college could not be found.");
    if (college.status !== "ACTIVE") {
      throw new ApiError(409, "COLLEGE_NOT_ACTIVE", "Approve the college before adding an admin.");
    }
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new ApiError(409, "EMAIL_IN_USE", "An account with that email already exists.");
  }
  const pending = await prisma.adminInvite.findFirst({
    where: { email: input.email, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (pending) {
    throw new ApiError(409, "INVITE_PENDING", "An invitation is already open for that email.");
  }

  const raw = randomToken(32);
  const invite = await prisma.adminInvite.create({
    data: {
      email: input.email,
      fullName: input.fullName,
      staffId: input.staffId ?? null,
      role: input.role,
      collegeId,
      tokenHash: sha256(raw),
      invitedBy: session.userId,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
    select: { id: true },
  });

  const url = `${env.appUrl}/admin/invite/${encodeURIComponent(raw)}`;

  try {
    await sendAdminInviteEmail(input.email, input.fullName, input.role, url);
  } catch (error) {
    // The link is useless if it never arrives. Revoke it and report the truth.
    await prisma.adminInvite
      .update({ where: { id: invite.id }, data: { revokedAt: new Date() } })
      .catch(() => undefined);
    console.error("[admin] invite email failed", error);
    throw new ApiError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "The invitation email could not be sent, so no invitation is open. Try again.",
    );
  }

  await recordAudit({
    action: "admin.invite.created",
    outcome: "SUCCESS",
    actorId: session.userId,
    target: invite.id,
    collegeId,
    detail: `${input.role} for ${input.email}`,
  });

  return { inviteId: invite.id, devInviteUrl: env.devLinkPreview ? url : null };
}

export async function revokeInvite(session: AdminSession, inviteId: string): Promise<void> {
  const invite = await prisma.adminInvite.findUnique({
    where: { id: inviteId },
    select: { id: true, collegeId: true, acceptedAt: true, revokedAt: true, email: true },
  });
  if (!invite || invite.acceptedAt || invite.revokedAt) {
    throw new ApiError(404, "INVITE_NOT_FOUND", "That invitation is no longer open.");
  }
  if (!isSuperAdmin(session.role) && invite.collegeId !== session.collegeId) {
    throw new ApiError(404, "INVITE_NOT_FOUND", "That invitation is no longer open.");
  }

  await prisma.adminInvite.update({ where: { id: invite.id }, data: { revokedAt: new Date() } });
  await recordAudit({
    action: "admin.invite.revoked",
    outcome: "SUCCESS",
    actorId: session.userId,
    target: invite.id,
    collegeId: invite.collegeId,
    detail: invite.email,
  });
}

/** Promotes or demotes a college administrator. Super admin only. */
export async function changeAdministratorRole(
  session: AdminSession,
  userId: string,
  role: "COLLEGE_ADMIN" | "FACULTY",
): Promise<{ userId: string; role: string }> {
  if (!isSuperAdmin(session.role)) {
    throw new ApiError(403, "PLATFORM_ONLY", "Only the platform team can change an admin's role.");
  }
  const member = await prisma.collegeStaff.findUnique({
    where: { userId },
    select: { userId: true, collegeId: true, user: { select: { role: true, status: true } } },
  });
  if (!member) {
    throw new ApiError(
      409,
      "NOT_COLLEGE_STAFF",
      "Only a college staff account can hold the college admin role. Use account suspension for a super admin.",
    );
  }
  if (member.user.role === SUPER_ADMIN_ROLE) {
    throw new ApiError(403, "PLATFORM_ONLY", "A super admin role is not changed here.");
  }
  if (member.user.role === role) {
    throw new ApiError(409, "NO_CHANGE", "That role is already set.");
  }
  if (role === "FACULTY" && member.user.role === COLLEGE_ADMIN_ROLE) {
    const admins = await prisma.user.count({
      where: { role: COLLEGE_ADMIN_ROLE, status: "ACTIVE", staff: { collegeId: member.collegeId } },
    });
    if (admins <= 1) {
      throw new ApiError(409, "LAST_ADMIN", "Add another college admin before changing this role.");
    }
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: member.userId }, data: { role } }),
    prisma.session.deleteMany({ where: { userId: member.userId } }),
    prisma.trustedDevice.updateMany({
      where: { userId: member.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await recordAudit({
    action: "admin.role.changed",
    outcome: "SUCCESS",
    actorId: session.userId,
    target: member.userId,
    collegeId: member.collegeId,
    detail: `${member.user.role} -> ${role}`,
  });
  await securityAlert(
    "admin.role.changed",
    `Account ${member.userId} moved from ${member.user.role} to ${role} by ${session.userId}.`,
  );

  return { userId: member.userId, role };
}

export type InvitePreview = {
  email: string;
  fullName: string;
  role: string;
  collegeName: string | null;
  expiresAt: string;
};

/** Public invitation lookup: only the non-secret fields the page needs. */
export async function previewInvite(rawToken: string): Promise<InvitePreview | null> {
  if (!rawToken || rawToken.length > 200) return null;
  const invite = await prisma.adminInvite.findFirst({
    where: {
      tokenHash: sha256(rawToken),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      email: true,
      fullName: true,
      role: true,
      expiresAt: true,
      collegeId: true,
    },
  });
  if (!invite) return null;

  const college = invite.collegeId
    ? await prisma.college.findUnique({
        where: { id: invite.collegeId },
        select: { name: true, status: true },
      })
    : null;
  if (invite.role === COLLEGE_ADMIN_ROLE && college?.status !== "ACTIVE") return null;

  return {
    email: invite.email,
    fullName: invite.fullName,
    role: invite.role,
    collegeName: college?.name ?? null,
    expiresAt: invite.expiresAt.toISOString(),
  };
}

/**
 * Accepts an invitation: the only place an administrator account is created by
 * invitation. Password policy and the breach check run before anything is
 * written, and the invite is claimed atomically so it works once.
 */
export async function acceptInvite(
  input: AdminInviteAcceptInput,
  meta: { ip: string; userAgent: string | null },
): Promise<{ email: string; role: string }> {
  const invite = await prisma.adminInvite.findFirst({
    where: {
      tokenHash: sha256(input.token),
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      staffId: true,
      role: true,
      collegeId: true,
    },
  });
  if (!invite) {
    throw new ApiError(400, "INVITE_INVALID", "This invitation link is not valid or has expired.");
  }
  if (invite.role !== SUPER_ADMIN_ROLE && invite.role !== COLLEGE_ADMIN_ROLE) {
    throw new ApiError(400, "INVITE_INVALID", "This invitation link is not valid.");
  }

  const policy = checkPasswordPolicy(input.password, { email: invite.email });
  if (!policy.ok) {
    throw new ApiError(422, "WEAK_PASSWORD", policy.message);
  }
  if (await isBreachedPassword(input.password)) {
    throw new ApiError(
      422,
      "BREACHED_PASSWORD",
      "That password appears in a public breach. Choose a different one.",
    );
  }

  if (invite.role === COLLEGE_ADMIN_ROLE) {
    if (!invite.collegeId || !invite.staffId) {
      throw new ApiError(400, "INVITE_INVALID", "This invitation link is not valid.");
    }
    const college = await prisma.college.findUnique({
      where: { id: invite.collegeId },
      select: { status: true },
    });
    if (college?.status !== "ACTIVE") {
      throw new ApiError(409, "COLLEGE_NOT_ACTIVE", "This college cannot add administrators yet.");
    }
  }

  const existing = await prisma.user.findUnique({
    where: { email: invite.email },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(409, "EMAIL_IN_USE", "An account with that email already exists. Sign in instead.");
  }

  const passwordHash = await hashPassword(input.password);
  const claimed = await prisma.adminInvite.updateMany({
    where: { id: invite.id, acceptedAt: null, revokedAt: null },
    data: { acceptedAt: new Date() },
  });
  if (claimed.count !== 1) {
    throw new ApiError(400, "INVITE_INVALID", "This invitation link has already been used.");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: invite.email,
          passwordHash,
          role: invite.role,
          status: "ACTIVE",
          emailVerifiedAt: new Date(),
        },
        select: { id: true },
      });
      if (invite.role === COLLEGE_ADMIN_ROLE && invite.collegeId && invite.staffId) {
        await tx.collegeStaff.create({
          data: {
            userId: user.id,
            collegeId: invite.collegeId,
            staffId: invite.staffId,
            fullName: invite.fullName,
            designation: "College administrator",
          },
        });
      }
    });
  } catch (error) {
    // Put the invitation back so a transient failure does not burn the link.
    await prisma.adminInvite.update({ where: { id: invite.id }, data: { acceptedAt: null } });
    console.error("[admin] invite accept failed", error);
    throw new ApiError(409, "INVITE_CONFLICT", "That Staff ID or email is already in use.");
  }

  await prisma.adminInvite.updateMany({
    where: { email: invite.email, id: { not: invite.id }, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await recordAudit({
    action: "admin.invite.accepted",
    outcome: "SUCCESS",
    target: invite.id,
    collegeId: invite.collegeId,
    ip: meta.ip,
    userAgent: meta.userAgent,
    detail: `${invite.role} for ${invite.email}`,
  });

  return { email: invite.email, role: invite.role };
}
