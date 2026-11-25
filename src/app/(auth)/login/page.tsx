import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getAuthContext } from "@/lib/auth/session";
import { DEMO_CREDENTIALS } from "@/lib/demo-credentials";
import { ensureDemoAccounts } from "@/lib/demo";

export const metadata: Metadata = { title: "Sign in" };

const notices: Record<string, string> = {
  verified: "Email confirmed. Sign in to continue.",
  reset: "Password updated. Sign in with your new password.",
  signedout: "You have been signed out.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getAuthContext();
  if (session) redirect("/dashboard");

  const params = await searchParams;
  const noticeKey = typeof params.notice === "string" ? params.notice : undefined;
  const notice = noticeKey ? notices[noticeKey] : undefined;

  // Development only: make sure the demo logins exist before offering them.
  const demoReady = await ensureDemoAccounts();

  return (
    <AuthShell>
      <AuthCard
        eyebrow="Welcome back"
        title="Sign in to UniBridge"
        subtitle="Use your College ID and your own ID — no shared logins."
      >
        <LoginForm notice={notice} demo={demoReady ? DEMO_CREDENTIALS : null} />
      </AuthCard>
    </AuthShell>
  );
}
