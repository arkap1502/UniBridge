import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailClient } from "@/components/auth/verify-email-client";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : null;

  return (
    <AuthShell>
      <AuthCard
        eyebrow="Email verification"
        title="Confirm your email"
        subtitle="One step to activate your UniBridge account."
      >
        <VerifyEmailClient token={token} />
      </AuthCard>
    </AuthShell>
  );
}
