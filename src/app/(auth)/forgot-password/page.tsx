import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <AuthCard
        eyebrow="Account recovery"
        title="Forgot your password?"
        subtitle="We email a one-time link. It expires in 30 minutes."
      >
        <ForgotPasswordForm />
      </AuthCard>
    </AuthShell>
  );
}
