import "server-only";

import { redirect } from "next/navigation";

import { getAdminSession, type AdminSession } from "@/lib/admin/access";
import { isSuperAdmin } from "@/lib/admin/policy";

/** Server-rendered admin pages: no session means the admin sign-in screen. */
export async function requireAdminPage(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login?notice=security");
  return session;
}

export async function requireSuperAdminPage(): Promise<AdminSession> {
  const session = await requireAdminPage();
  if (!isSuperAdmin(session.role)) redirect("/admin");
  return session;
}
