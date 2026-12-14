import type { NavGroup, NavItem } from "@/components/app/app-nav";
import { isSuperAdmin, type AdminRole } from "@/lib/admin/policy";

/**
 * Sidebar per admin role. A college admin never receives a platform link, so a
 * typed URL is the only way to try one, and the server guard still refuses it.
 */
export function adminNavFor(role: AdminRole): readonly NavGroup[] {
  const common: NavGroup[] = [
    {
      label: "Overview",
      items: [{ label: "Dashboard", href: "/admin", icon: "home" }],
    },
  ];

  if (isSuperAdmin(role)) {
    return [
      ...common,
      {
        label: "Platform",
        items: [
          { label: "Colleges", href: "/admin/colleges", icon: "building" },
          { label: "Approval queue", href: "/admin/colleges/pending", icon: "checkCircle" },
          { label: "Accounts", href: "/admin/accounts", icon: "users" },
          { label: "Administrators", href: "/admin/administrators", icon: "idCard" },
        ],
      },
      {
        label: "Trust",
        items: [
          { label: "Audit log", href: "/admin/audit", icon: "clipboard" },
          { label: "Security", href: "/admin/security", icon: "shield" },
          { label: "Configuration", href: "/admin/settings", icon: "sliders" },
          { label: "System health", href: "/admin/health", icon: "chart" },
        ],
      },
    ];
  }

  const collegeItems: NavItem[] = [
    { label: "My college", href: "/admin/colleges", icon: "building" },
    { label: "Students & staff", href: "/admin/accounts", icon: "users" },
    { label: "Verifications", href: "/admin/verifications", icon: "checkCircle" },
    { label: "Administrators", href: "/admin/administrators", icon: "idCard" },
  ];

  return [
    ...common,
    { label: "My college", items: collegeItems },
    {
      label: "Trust",
      items: [
        { label: "Audit log", href: "/admin/audit", icon: "clipboard" },
        { label: "Security", href: "/admin/security", icon: "shield" },
      ],
    },
  ];
}
