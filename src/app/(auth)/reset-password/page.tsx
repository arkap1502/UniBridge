import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : null;

  return (
    <AuthShell>
      <AuthCard
        eyebrow="Account recovery"
        title="Choose a new password"
        subtitle="Setting a new password signs out every other device."
      >
        <ResetPasswordForm token={token} />
      </AuthCard>
    </AuthShell>
  );
}
