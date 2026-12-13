import type { NavGroup, NavItem } from "@/components/app/app-nav";
import { ACADEMIC_ROLES, ADMIN_ROLES, LIBRARY_ROLES, PLACEMENT_ROLES } from "@/lib/college/roles";

/**
 * The server rejects a call the role cannot make; hiding the link as well keeps
 * the interface honest instead of leading a librarian into a 403 panel.
 *
 * Kept in a plain module (no React, no `server-only`) so the mapping can be
 * unit tested and so it cannot drift from the role lists the API enforces.
 */
export function collegeNavFor(role: string): readonly NavGroup[] {
  const can = (roles: readonly string[]) => roles.includes(role);

  const academicItems: NavItem[] = [
    { label: "Students", href: "/college/students", icon: "users" },
    { label: "Analytics", href: "/college/analytics", icon: "chart" },
  ];
  const libraryItems: NavItem[] = [{ label: "Library", href: "/library", icon: "library" }];
  const placementItems: NavItem[] = [
    { label: "Placements", href: "/college/placements", icon: "briefcase" },
  ];
  const verificationItems: NavItem[] = [
    { label: "Verifications", href: "/college/verifications", icon: "checkCircle", badge: "3" },
    { label: "Announcements", href: "/college/announcements", icon: "bell" },
  ];
  const announcementOnly: NavItem[] = [
    { label: "Announcements", href: "/college/announcements", icon: "bell" },
  ];
  const adminItems: NavItem[] = [{ label: "Staff", href: "/college/staff", icon: "idCard" }];

  return [
    {
      label: "Institution",
      items: [
        { label: "Overview", href: "/college", icon: "pie" },
        ...(can(ACADEMIC_ROLES) ? academicItems : []),
        { label: "Videos", href: "/college/videos", icon: "video" },
      ],
    },
    {
      label: "Operations",
      items: [
        ...(can(LIBRARY_ROLES) ? libraryItems : []),
        { label: "Meet", href: "/meet", icon: "video" },
        ...(can(PLACEMENT_ROLES) ? placementItems : []),
        ...(can(ACADEMIC_ROLES) ? verificationItems : announcementOnly),
        ...(can(ADMIN_ROLES) ? adminItems : []),
      ],
    },
    {
      label: "Account",
      items: [
        { label: "Notifications", href: "/notifications", icon: "bell" },
        { label: "Security", href: "/security", icon: "lock" },
      ],
    },
  ];
}
