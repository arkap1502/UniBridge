import { AdminNav } from "@/components/admin/admin-nav";
import { Brand } from "@/components/brand";
import { adminNavFor } from "@/lib/admin/nav";
import { isSuperAdmin } from "@/lib/admin/policy";
import type { AdminSession } from "@/lib/admin/access";
import { initialsOf } from "@/lib/viewer";

/** The separate admin portal shell. Students and the college app keep theirs. */
export function AdminShell({
  session,
  children,
}: {
  session: AdminSession;
  children: React.ReactNode;
}) {
  const superAdmin = isSuperAdmin(session.role);
  const groups = adminNavFor(session.role);
  const roleLabel = superAdmin ? "Platform super admin" : "College admin";
  const scopeLabel = superAdmin ? "UniBridge platform" : (session.collegeName ?? "Your college");

  return (
    <div className="min-h-dvh bg-mist lg:flex">
      <AdminNav
        groups={groups}
        name={session.name}
        email={session.email}
        roleLabel={roleLabel}
        scopeLabel={scopeLabel}
        initials={initialsOf(session.name) || "AD"}
      />
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1120px] px-5 pt-7 pb-16 sm:px-8 sm:pt-9">
          {children}
        </div>
      </main>
    </div>
  );
}

/** Compact top strip used on the login and invitation screens. */
export function AdminAuthHeader() {
  return (
    <header className="flex items-center justify-between gap-3 bg-ink px-5 py-4 sm:px-8">
      <div className="flex items-center gap-3">
        <Brand tone="light" />
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-semibold text-white/70">
          Admin portal
        </span>
      </div>
      <a href="/login" className="text-[11.5px] font-semibold text-white/60 hover:text-white">
        Student or college sign-in
      </a>
    </header>
  );
}
