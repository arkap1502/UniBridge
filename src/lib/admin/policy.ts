/**
 * Admin authorization rules as plain functions.
 *
 * No database, no React and no `server-only`, so the rules can be unit tested
 * and the API guard, the page guard and the navigation all read one source.
 * A role check on the client is a convenience only; every decision here is
 * made again on the server before a row changes.
 */

export const SUPER_ADMIN_ROLE = "PLATFORM_ADMIN";
export const COLLEGE_ADMIN_ROLE = "COLLEGE_ADMIN";
export const ADMIN_ROLES = [SUPER_ADMIN_ROLE, COLLEGE_ADMIN_ROLE] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

/** Roles an admin may put on an existing college staff account. */
export const STAFF_ROLE_CHOICES = ["COLLEGE_ADMIN", "FACULTY", "PLACEMENT", "LIBRARIAN"] as const;

export type AccountStatus = "ACTIVE" | "SUSPENDED";

export type AdminActor = {
  userId: string;
  role: AdminRole;
  collegeId: string | null;
};

export type AdminTarget = {
  userId: string;
  role: string;
  collegeId: string | null;
  isStudent: boolean;
};

export function isAdminRole(role: string): role is AdminRole {
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

export function isSuperAdmin(role: string): boolean {
  return role === SUPER_ADMIN_ROLE;
}

/** Super admins see every college; a college admin sees only their own. */
export function canReachCollege(actor: AdminActor, collegeId: string): boolean {
  if (isSuperAdmin(actor.role)) return true;
  return actor.collegeId !== null && actor.collegeId === collegeId;
}

/** A college admin can run their own college; only a super admin can act on it. */
export function canManageCollegeSettings(actor: AdminActor, collegeId: string): boolean {
  return canReachCollege(actor, collegeId);
}

/**
 * Why an actor may not act on an account, or null when the action is allowed.
 * Kept as a reason so the API can answer precisely without leaking rows.
 */
export function accountActionBlock(
  actor: AdminActor,
  target: AdminTarget,
  action: "VIEW" | "SUSPEND" | "REACTIVATE" | "CHANGE_ROLE" | "EDIT_STUDENT_ID",
): string | null {
  if (actor.userId === target.userId) {
    return "You cannot change your own admin account here.";
  }

  if (isSuperAdmin(actor.role)) {
    // Even a super admin cannot lift the block on another super admin by
    // accident; the accounts screen must never be a one-click takeover.
    if (target.role === SUPER_ADMIN_ROLE && action !== "VIEW") {
      return "Manage super admin access from the administrators page.";
    }
    return null;
  }

  // College admin: strict isolation to the assigned college.
  if (target.collegeId === null || target.collegeId !== actor.collegeId) {
    return "That account is not in your college.";
  }
  if (target.role === SUPER_ADMIN_ROLE || target.role === COLLEGE_ADMIN_ROLE) {
    return "Only a platform super admin can manage an administrator account.";
  }
  if (action === "CHANGE_ROLE") return null;
  if (action === "EDIT_STUDENT_ID" && !target.isStudent) {
    return "Only student IDs can be corrected here.";
  }
  return null;
}

/** Roles an actor may assign with a role change (never super admin this way). */
export function assignableRoles(actorRole: AdminRole): string[] {
  if (isSuperAdmin(actorRole)) return [...STAFF_ROLE_CHOICES];
  return STAFF_ROLE_CHOICES.filter((role) => role !== COLLEGE_ADMIN_ROLE);
}

export function canAssignRole(actorRole: AdminRole, targetRole: string): boolean {
  return assignableRoles(actorRole).includes(targetRole);
}

/** Super admin only. A college admin can never see platform-wide surfaces. */
export function requiresSuperAdmin(path: string): boolean {
  return path.startsWith("/admin/colleges") && path !== "/admin/colleges";
}
