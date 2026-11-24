"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";
import { cx } from "@/lib/cx";

type Role = "STUDENT" | "COLLEGE_STAFF";

const roles: Array<{ id: Role; label: string }> = [
  { id: "STUDENT", label: "Student" },
  { id: "COLLEGE_STAFF", label: "College" },
];

export function LoginForm({ notice }: { notice?: string }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>("STUDENT");
  const [collegeId, setCollegeId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [password, setPassword] = useState("");
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const isStudent = role === "STUDENT";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});

    try {
      await postJson("/api/v1/auth/login", {
        role,
        collegeId: collegeId.trim().toUpperCase(),
        memberId: memberId.trim(),
        password,
      });
      router.replace("/dashboard");
      router.refresh();
    } catch (caught) {
      if (caught instanceof RequestError) {
        setError(caught.message);
        const next: Record<string, string> = {};
        for (const detail of caught.details) next[detail.field] = detail.message;
        setFieldErrors(next);
      } else {
        setError("Something went wrong. Please try again.");
      }
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div
        role="tablist"
        aria-label="Sign in as"
        className="grid grid-cols-2 gap-1 rounded-xl bg-mist p-1 ring-1 ring-line"
      >
        {roles.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={role === option.id}
            tabIndex={role === option.id ? 0 : -1}
            onClick={() => {
              setRole(option.id);
              setMemberId("");
              setFieldErrors({});
              setError(null);
            }}
            className={cx(
              "h-9 rounded-[9px] text-[13.5px] font-semibold transition",
              role === option.id
                ? "bg-white text-ink shadow-[0_2px_8px_rgba(18,32,58,0.08)]"
                : "text-slate-ink hover:text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <TextField
        label="College ID"
        name="collegeId"
        value={collegeId}
        onChange={(event) => setCollegeId(event.target.value.toUpperCase())}
        placeholder="COL-7K2M9X"
        hint="Six characters after COL-, issued by your college."
        error={fieldErrors.collegeId}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={10}
        className="[&_input]:font-mono [&_input]:tracking-[0.08em]"
        required
      />

      <TextField
        key={role}
        label={isStudent ? "Student ID" : "Staff ID"}
        name="memberId"
        value={memberId}
        onChange={(event) => setMemberId(event.target.value)}
        placeholder={isStudent ? "2024CS0147" : "EMP-1042"}
        hint={isStudent ? "Your college roll or enrolment number." : "Your employee number."}
        error={fieldErrors.memberId}
        autoComplete="username"
        spellCheck={false}
        maxLength={32}
        required
      />

      <PasswordField
        label="Password"
        name="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        onKeyUp={(event) => setCapsLock(event.getModifierState?.("CapsLock") ?? false)}
        onBlur={() => setCapsLock(false)}
        placeholder="Enter your password"
        error={fieldErrors.password}
        autoComplete="current-password"
        trailingLabel={
          <Link
            href="/forgot-password"
            className="text-[12px] font-semibold text-teal-deep hover:underline"
          >
            Forgot password?
          </Link>
        }
        maxLength={128}
        required
      />

      {capsLock ? (
        <p className="-mt-1 flex items-center gap-1.5 text-[12px] font-medium text-[#b45309]">
          <span className="flex h-4 w-4 items-center justify-center rounded-[4px] border border-[#b45309]/40 text-[9px] font-bold">
            ⇪
          </span>
          Caps Lock is on
        </p>
      ) : null}

      <Button type="submit" loading={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </Button>

      <p className="pt-1 text-center text-[13px] text-slate-ink">
        New to UniBridge?{" "}
        <Link href="/register" className="font-semibold text-teal-deep hover:underline">
          Create an account
        </Link>
      </p>

      <details className="group rounded-xl border border-line bg-mist/60 px-3.5 py-3 text-[12.5px] text-slate-ink">
        <summary className="cursor-pointer list-none font-semibold text-ink marker:hidden">
          <span className="inline-flex w-full items-center justify-between gap-2">
            Forgot my ID?
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className="h-3.5 w-3.5 transition group-open:rotate-180"
            >
              <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
        </summary>
        <p className="mt-2 leading-relaxed">
          Your <strong className="font-semibold text-ink">College ID</strong> is on your admission or
          appointment letter. Your{" "}
          <strong className="font-semibold text-ink">{isStudent ? "Student ID" : "Staff ID"}</strong>{" "}
          is on your ID card. If either is missing, ask your college office — IDs are never shared
          over email.
        </p>
      </details>

      <p className="text-center text-[11px] leading-relaxed text-muted">
        IDs only identify you. Access always needs your password.
      </p>
    </form>
  );
}
