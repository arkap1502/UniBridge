"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";

type LoginResult = {
  signedIn?: boolean;
  mfaRequired?: boolean;
  purpose?: "verify" | "enroll";
  challengeToken?: string;
  redirectTo?: string;
};

/**
 * Admin sign-in: email, password, optional remembered device, then a code.
 * The password is never kept in state after the request, and every failure
 * shows the same message the server sent.
 */
export function AdminLoginForm({ notice }: { notice?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function handleError(caught: unknown) {
    if (caught instanceof RequestError) {
      setError(caught.message);
      const next: Record<string, string> = {};
      for (const detail of caught.details) next[detail.field] = detail.message;
      setFieldErrors(next);
    } else {
      setError("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});

    try {
      if (challenge) {
        await postJson("/api/v1/admin/auth/mfa", {
          challengeToken: challenge,
          code,
          rememberDevice,
        });
        router.replace("/admin");
        router.refresh();
        return;
      }

      const result = await postJson<LoginResult>("/api/v1/admin/auth/login", {
        email: email.trim().toLowerCase(),
        password,
        rememberDevice,
      });

      if (result?.mfaRequired && result.challengeToken) {
        if (result.purpose === "enroll") {
          // A super admin must enrol; no session exists yet.
          router.push(`/security/mfa-setup?token=${encodeURIComponent(result.challengeToken)}`);
          return;
        }
        setPassword("");
        setChallenge(result.challengeToken);
        setBusy(false);
        return;
      }

      router.replace(result?.redirectTo ?? "/admin");
      router.refresh();
    } catch (caught) {
      handleError(caught);
    }
  }

  if (challenge) {
    return (
      <form onSubmit={submit} noValidate className="space-y-4">
        {error ? <Alert tone="error">{error}</Alert> : null}
        <div>
          <h2 className="text-[15px] font-bold text-ink">Two-step check</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-ink">
            Enter the 6-digit code from your authenticator app. A recovery code works too.
          </p>
        </div>

        <TextField
          label="Code"
          name="code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="123456"
          autoComplete="one-time-code"
          inputMode="numeric"
          maxLength={20}
          className="[&_input]:font-mono [&_input]:tracking-[0.2em]"
          required
        />

        <label className="flex items-start gap-2.5 rounded-xl border border-line bg-mist/60 px-3 py-2.5">
          <input
            type="checkbox"
            checked={rememberDevice}
            onChange={(event) => setRememberDevice(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line text-teal focus:ring-teal"
          />
          <span className="text-[12px] leading-relaxed text-slate-ink">
            Remember this device for 180 days. You can forget it from Security.
          </span>
        </label>

        <Button type="submit" loading={busy}>
          {busy ? "Checking…" : "Continue"}
        </Button>

        <button
          type="button"
          onClick={() => {
            setChallenge(null);
            setCode("");
            setError(null);
          }}
          className="w-full text-center text-[12.5px] font-semibold text-slate-ink hover:text-ink"
        >
          Use a different account
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <TextField
        label="Admin email"
        name="email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldErrors.email}
        autoComplete="username"
        placeholder="you@unibridge.example.edu"
        maxLength={254}
        required
      />

      <PasswordField
        label="Password"
        name="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password}
        autoComplete="current-password"
        placeholder="Enter your password"
        trailingLabel={
          <Link href="/forgot-password" className="text-[12px] font-semibold text-teal-deep hover:underline">
            Forgot password?
          </Link>
        }
        maxLength={128}
        required
      />

      <label className="flex items-start gap-2.5 rounded-xl border border-line bg-mist/60 px-3 py-2.5">
        <input
          type="checkbox"
          checked={rememberDevice}
          onChange={(event) => setRememberDevice(event.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-line text-teal focus:ring-teal"
        />
        <span className="text-[12px] leading-relaxed text-slate-ink">
          Remember this device. The next sign-in on this browser skips the code step.
        </span>
      </label>

      <Button type="submit" loading={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>

      <p className="text-center text-[11px] leading-relaxed text-muted">
        Admin accounts are created by invitation only. There is no public admin sign-up.
      </p>
    </form>
  );
}
