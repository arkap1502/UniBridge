import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getAuthContext, type AuthContext } from "@/lib/auth/session";
import { env } from "@/lib/env";

/** Dev-only cookie that lets the signed-out preview switch role. */
const PREVIEW_ROLE_COOKIE = "ub.preview.role";

/**
 * Stand-in student account used only while DEV_AUTH_BYPASS is on, so the app
 * screens can be opened without signing in. Display data, never a session.
 */
const previewStudent: AuthContext = {
  sessionId: "preview",
  verifiedAt: null,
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
    domain: "Information Technology",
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

/** Matching stand-in for the college side of the design preview. */
const previewStaff: AuthContext = {
  sessionId: "preview",
  verifiedAt: null,
  user: {
    id: "preview",
    email: "ananya.bose@example.edu",
    role: "PLACEMENT",
    status: "ACTIVE",
    emailVerifiedAt: new Date(0),
  },
  staff: {
    staffId: "EMP-1042",
    fullName: "Ananya Bose",
    designation: "Placement Officer",
  },
  student: null,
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

  let context = session;
  if (!context && env.devAuthBypass) {
    const store = await cookies();
    context =
      store.get(PREVIEW_ROLE_COOKIE)?.value === "college" ? previewStaff : previewStudent;
  }
  if (!context) redirect("/login");
  // Platform team members never use the college or student shell.
  if (context.user.role === "PLATFORM_ADMIN") redirect("/platform");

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

/** Student-only screens: college staff are sent to their own overview. */
export async function requireStudent(): Promise<Viewer> {
  const viewer = await getViewer();
  if (viewer.isStaff) redirect("/college");
  return viewer;
}

/** College-only screens: students are sent back to their dashboard. */
export async function requireStaff(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer.isStaff) redirect("/dashboard");
  return viewer;
}

/**
 * College screen for a subset of roles. The API already refuses a role it does
 * not own; this keeps the server-rendered page from loading data the navigation
 * hides, so a typed URL cannot widen a librarian's view.
 */
export async function requireCollegeRole(roles: readonly string[]): Promise<Viewer> {
  const viewer = await requireStaff();
  // The design preview runs as a display-only stand-in, never a real session.
  if (viewer.preview) return viewer;
  if (!roles.includes(viewer.context.user.role)) redirect("/college");
  return viewer;
}
