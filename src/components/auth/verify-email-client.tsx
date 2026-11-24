"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, postJson } from "@/lib/client/api";

export function VerifyEmailClient({ token }: { token: string | null }) {
  const [state, setState] = useState<"idle" | "working" | "success" | "error">(
    token ? "working" : "error",
  );
  const [message, setMessage] = useState(
    token ? "" : "This verification link is incomplete. Open the link from your email again.",
  );
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;

    postJson<{ role: string }>("/api/v1/auth/verify-email", { token })
      .then(() => {
        setState("success");
      })
      .catch((caught: unknown) => {
        setState("error");
        setMessage(
          caught instanceof RequestError
            ? caught.message
            : "We could not verify this link. Please try again.",
        );
      });
  }, [token]);

  if (state === "working") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-mist px-4 py-3.5 text-[13px] text-slate-ink">
        <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 animate-spin text-teal">
          <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.25" />
          <path d="M17.5 10A7.5 7.5 0 0010 2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Confirming your email…
      </div>
    );
  }

  if (state === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          Email confirmed. Your account is active — sign in with your College ID, your own ID and
          your password.
        </Alert>
        <p className="text-[12.5px] leading-relaxed text-slate-ink">
          Students also need their college to confirm their Student ID before applying to jobs.
          College accounts wait for platform approval.
        </p>
        <Link href="/login?notice=verified">
          <Button>Continue to sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Alert tone="error">{message}</Alert>
      <p className="text-[12.5px] leading-relaxed text-slate-ink">
        Links expire after 30 minutes and work once. If yours has expired, request a password reset
        to confirm your email, or register again with the same address.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href="/login" className="sm:flex-1">
          <Button variant="secondary">Back to sign in</Button>
        </Link>
        <Link href="/register" className="sm:flex-1">
          <Button variant="secondary">Register again</Button>
        </Link>
      </div>
    </div>
  );
}
