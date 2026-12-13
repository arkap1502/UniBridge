import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { MfaSetupForm } from "@/components/auth/mfa-setup-form";

export const metadata: Metadata = { title: "Two-step sign-in" };
export const dynamic = "force-dynamic";

export default async function MfaSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token.slice(0, 600) : "";

  return (
    <AuthShell>
      <AuthCard
        eyebrow="Account security"
        title="Protect your account"
        subtitle="Your password was correct. Add a second step before you continue."
      >
        {token ? (
          <MfaSetupForm token={token} />
        ) : (
          <p className="text-[13px] text-slate-ink">
            This setup link is incomplete. Sign in again to restart.
          </p>
        )}
      </AuthCard>
    </AuthShell>
  );
}
