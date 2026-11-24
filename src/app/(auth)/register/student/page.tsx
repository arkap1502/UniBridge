import type { Metadata } from "next";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { StudentRegisterForm } from "@/components/auth/student-register-form";

export const metadata: Metadata = { title: "Student registration" };

export default function StudentRegisterPage() {
  return (
    <AuthShell>
      <AuthCard
        eyebrow="Student sign-up"
        title="Join with your college ID"
        subtitle="Your college confirms your Student ID, so only real students get through."
        wide
      >
        <StudentRegisterForm />
      </AuthCard>
    </AuthShell>
  );
}
