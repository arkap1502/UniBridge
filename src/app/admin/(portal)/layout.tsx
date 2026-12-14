import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminSession } from "@/lib/admin/access";
import { isAdminRole } from "@/lib/admin/policy";
import { getAuthContext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Admin portal" };
export const dynamic = "force-dynamic";

/**
 * Server guard for every admin screen. A student or a non-admin staff member
 * is sent to their own area; an admin who is missing a required second factor
 * is sent back to the sign-in screen to finish it.
 */
export default async function AdminPortalLayout({ children }: { children: React.ReactNode }) {
  const context = await getAuthContext();
  if (!context) redirect("/admin/login");

  if (!isAdminRole(context.user.role)) {
    redirect(context.staff ? "/college" : "/dashboard");
  }

  const session = await getAdminSession();
  if (!session) redirect("/admin/login?notice=security");

  return <AdminShell session={session}>{children}</AdminShell>;
}
