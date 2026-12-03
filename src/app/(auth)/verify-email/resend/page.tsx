import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { ResendVerificationForm } from "@/components/auth/resend-verification-form";

export const metadata: Metadata = { title: "Resend verification" };

export default function ResendVerificationPage() {
  return (
    <AuthShell>
      <AuthCard
        eyebrow="Email verification"
        title="Send a new link"
        subtitle="Enter the email you registered with and we will send a fresh confirmation link."
      >
        <ResendVerificationForm />
      </AuthCard>
    </AuthShell>
  );
}
