import type { Metadata } from "next";

import { AdminAuthHeader } from "@/components/admin/admin-shell";
import { AcceptInviteForm } from "@/components/admin/admin-forms";
import { previewInvite } from "@/lib/admin/administrators";

export const metadata: Metadata = { title: "Admin invitation" };
export const dynamic = "force-dynamic";

export default async function AdminInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await previewInvite(token);

  return (
    <div className="min-h-dvh bg-mist">
      <AdminAuthHeader />
      <main className="mx-auto flex max-w-[520px] flex-col px-5 py-10 sm:px-8">
        <section className="card-surface p-6 sm:p-7">
          {invite ? (
            <>
              <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-teal-deep uppercase">
                Invitation
              </p>
              <h1 className="text-[24px] leading-tight font-semibold tracking-tight text-ink">
                Hello, {invite.fullName}
              </h1>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-ink">
                You were invited as a{" "}
                {invite.role === "PLATFORM_ADMIN" ? "platform super admin" : "college admin"}
                {invite.collegeName ? ` for ${invite.collegeName}` : ""}. Choose your password now.
                The link works once.
              </p>
              <p className="mt-2 text-[11.5px] text-slate-ink">Account: {invite.email}</p>
              <div className="mt-5">
                <AcceptInviteForm token={token} />
              </div>
            </>
          ) : (
            <>
              <h1 className="text-[22px] font-semibold text-ink">This invitation is not valid</h1>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-ink">
                The link may have expired, been used already, or been revoked. Ask the administrator
                who invited you to send a new one.
              </p>
              <a
                href="/admin/login"
                className="mt-5 inline-block text-[13px] font-semibold text-teal-deep hover:underline"
              >
                Go to the admin sign-in
              </a>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
