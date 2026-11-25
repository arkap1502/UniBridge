import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { getAuthContext, type AuthContext } from "@/lib/auth/session";
import { env } from "@/lib/env";

/**
 * Stand-in account used only while DEV_AUTH_BYPASS is on, so the app screens can
 * be opened without signing in. It is display data, never a real session.
 */
const previewContext: AuthContext = {
  sessionId: "preview",
  user: {
    id: "preview",
    email: "riya.sharma@example.edu",
    role: "STUDENT",
    status: "ACTIVE",
    emailVerifiedAt: new Date(0),
  },
  staff: null,
  student: {
    rollNumber: "2024CS0147",
    fullName: "Riya Sharma",
    department: "Computer Science",
    course: "B.Tech",
    graduationYear: 2028,
    collegeApproved: true,
  },
  college: {
    id: "preview",
    name: "Calcutta Institute of Technology",
    code: "COL-7K2M9X",
    status: "ACTIVE",
    city: "Kolkata",
  },
  restrictedReason: null,
};

export type Viewer = {
  context: AuthContext;
  name: string;
  firstName: string;
  initials: string;
  /** College staff see the college navigation and screens. */
  isStaff: boolean;
  preview: boolean;
};

/** Roles that belong to a college placement cell and may open college screens. */
export const COLLEGE_ROLES = ["COLLEGE_ADMIN", "FACULTY", "PLACEMENT", "LIBRARIAN"] as const;

export function isCollegeRole(role: string): boolean {
  return (COLLEGE_ROLES as readonly string[]).includes(role);
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Resolves the signed-in viewer once per request, or sends them to sign in. */
export const getViewer = cache(async (): Promise<Viewer> => {
  const session = await getAuthContext();
  if (!session && !env.devAuthBypass) redirect("/login");

  const context = session ?? previewContext;
  const name = context.staff?.fullName ?? context.student?.fullName ?? context.user.email;
  const firstName = name.split(/\s+/)[0] ?? name;

  return {
    context,
    name,
    firstName,
    initials: initialsOf(name) || "UB",
    isStaff: isCollegeRole(context.user.role),
    preview: session === null,
  };
});
