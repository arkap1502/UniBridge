"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Brand } from "@/components/brand";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, postJson } from "@/lib/client/api";

export default function PlatformLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/v1/platform/auth/login", { email: email.trim(), password });
      router.push("/platform");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not sign in.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink px-5 py-10">
      <div className="w-full max-w-[380px] rounded-2xl bg-white p-6 shadow-2xl">
        <Brand />
        <h1 className="mt-5 text-[20px] font-bold text-ink">Platform team sign-in</h1>
        <p className="mt-1 text-[12px] text-slate-ink">
          Internal access only. College staff sign in from the main login page.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-3">
          {error ? <Alert tone="error">{error}</Alert> : null}
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink">Work email</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-ink outline-none focus:border-teal"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] font-semibold text-ink">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-white px-3 text-[13px] text-ink outline-none focus:border-teal"
            />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <a href="/login" className="mt-4 block text-center text-[11.5px] font-semibold text-slate-ink">
          Back to the college login
        </a>
      </div>
    </main>
  );
}
