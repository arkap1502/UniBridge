import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminAuthHeader } from "@/components/admin/admin-shell";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getAdminSession } from "@/lib/admin/access";

export const metadata: Metadata = { title: "Admin sign-in" };
export const dynamic = "force-dynamic";

const notices: Record<string, string> = {
  invite: "Password set. Sign in, then add two-step sign-in.",
  security: "Finish two-step sign-in to open the admin portal.",
  signedout: "You have been signed out.",
  reset: "Password updated. Sign in with your new password.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  const params = await searchParams;
  const key = typeof params.notice === "string" ? params.notice : undefined;
  const notice = key ? notices[key] : undefined;

  return (
    <div className="min-h-dvh bg-mist">
      <AdminAuthHeader />
      <main className="mx-auto flex max-w-[520px] flex-col px-5 py-10 sm:px-8">
        <section className="card-surface p-6 sm:p-7">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-teal-deep uppercase">
            Restricted access
          </p>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">
            Admin sign-in
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-ink">
            For platform super admins and college admins. Every sign-in is recorded.
          </p>
          <div className="mt-6">
            <AdminLoginForm notice={notice} />
          </div>
        </section>

        <p className="mt-5 text-center text-[11.5px] leading-relaxed text-slate-ink">
          Protected by Argon2id hashing, a second factor, rate limits and
          append-only audit logging.
        </p>
      </main>
    </div>
  );
}
