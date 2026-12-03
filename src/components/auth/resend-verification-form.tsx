"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";

export function ResendVerificationForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<{ devVerificationUrl: string | null } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await postJson<{ devVerificationUrl: string | null }>(
        "/api/v1/auth/verify-email/resend",
        { email },
      );
      setSent(result);
    } catch (caught) {
      setError(
        caught instanceof RequestError
          ? caught.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          If that address is waiting for verification, a fresh link is on its way. It expires in 30
          minutes.
        </Alert>
        <p className="text-[12.5px] leading-relaxed text-slate-ink">
          Open the newest link only — requesting another one cancels the previous link.
        </p>

        {sent.devVerificationUrl ? (
          <div className="rounded-xl border border-dashed border-teal/50 bg-teal-tint/60 px-3.5 py-3">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
              Development preview
            </p>
            <a
              href={sent.devVerificationUrl}
              className="mt-1.5 inline-flex text-[12.5px] font-semibold break-all text-teal-deep underline"
            >
              {sent.devVerificationUrl}
            </a>
          </div>
        ) : null}

        <Link href="/login">
          <Button variant="secondary">Back to sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <TextField
        label="College email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@college.edu"
        autoComplete="email"
        inputMode="email"
        required
      />
      <Button type="submit" loading={loading}>
        {loading ? "Sending…" : "Send a new link"}
      </Button>
      <p className="text-center text-[13px] text-slate-ink">
        Already confirmed?{" "}
        <Link href="/login" className="font-semibold text-teal-deep hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
