"use client";

import Link from "next/link";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";
import { PASSWORD_HINT } from "@/lib/validation/auth";

export function ResetPasswordForm({ token }: { token: string | null }) {
  const [values, setValues] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="space-y-4">
        <Alert tone="error">This reset link is incomplete. Request a new one from the sign-in page.</Alert>
        <Link href="/forgot-password">
          <Button variant="secondary">Request a new link</Button>
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <Alert tone="success">
          Password updated. Every other session has been signed out.
        </Alert>
        <Link href="/login?notice=reset">
          <Button>Sign in with the new password</Button>
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setErrors({});

    try {
      await postJson("/api/v1/auth/password/reset", { token, ...values });
      setDone(true);
    } catch (caught) {
      if (caught instanceof RequestError) {
        setError(caught.message);
        const next: Record<string, string> = {};
        for (const detail of caught.details) next[detail.field] = detail.message;
        setErrors(next);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <PasswordField
        label="New password"
        value={values.password}
        onChange={(event) => setValues((current) => ({ ...current, password: event.target.value }))}
        autoComplete="new-password"
        error={errors.password}
        hint={PASSWORD_HINT}
        required
      />
      <PasswordField
        label="Confirm new password"
        value={values.confirmPassword}
        onChange={(event) =>
          setValues((current) => ({ ...current, confirmPassword: event.target.value }))
        }
        autoComplete="new-password"
        error={errors.confirmPassword}
        required
      />
      <Button type="submit" loading={loading}>
        {loading ? "Updating…" : "Update password"}
      </Button>
      <p className="text-center text-[13px] text-slate-ink">
        <Link href="/login" className="font-semibold text-teal-deep hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
