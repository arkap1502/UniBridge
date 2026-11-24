import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { CollegeRegisterForm } from "@/components/auth/college-register-form";

export const metadata: Metadata = { title: "College registration" };

export default function CollegeRegisterPage() {
  return (
    <AuthShell>
      <AuthCard
        eyebrow="College sign-up"
        title="Register your institution"
        subtitle="Colleges are verified by our team before a College ID is issued."
        wide
      >
        <CollegeRegisterForm />
      </AuthCard>
    </AuthShell>
  );
}
