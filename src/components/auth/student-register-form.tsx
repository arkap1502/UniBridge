"use client";

import Link from "next/link";
import { useState } from "react";

import { Stepper } from "@/components/auth/stepper";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, SelectField, TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";
import { DEPARTMENTS, PASSWORD_HINT, WORK_MODES, YEARS_OF_STUDY } from "@/lib/validation/auth";

type Values = {
  fullName: string;
  collegeId: string;
  studentId: string;
  department: string;
  course: string;
  yearOfStudy: string;
  email: string;
  phone: string;
  preferredLocation: string;
  preferredWorkMode: string;
  password: string;
  confirmPassword: string;
};

const initialValues: Values = {
  fullName: "",
  collegeId: "",
  studentId: "",
  department: "",
  course: "",
  yearOfStudy: "",
  email: "",
  phone: "",
  preferredLocation: "",
  preferredWorkMode: "",
  password: "",
  confirmPassword: "",
};

const stepOneFields: Array<keyof Values> = [
  "fullName",
  "collegeId",
  "studentId",
  "department",
  "course",
  "yearOfStudy",
];

export function StudentRegisterForm() {
  const [step, setStep] = useState<1 | 2>(1);
  const [values, setValues] = useState<Values>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{
    devVerificationUrl: string | null;
    emailSent: boolean;
  } | null>(null);

  function update<K extends keyof Values>(key: K, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function continueToStepTwo() {
    const nextErrors: Partial<Record<keyof Values, string>> = {};
    for (const field of stepOneFields) {
      if (!values[field].trim()) nextErrors[field] = "This field is required.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setStep(2);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFormError(null);
    setErrors({});

    try {
      const result = await postJson<{ devVerificationUrl: string | null; emailSent: boolean }>(
        "/api/v1/auth/register/student",
        {
          ...values,
          collegeId: values.collegeId.trim().toUpperCase(),
          studentId: values.studentId.trim(),
          yearOfStudy: Number(values.yearOfStudy),
          preferredWorkMode: values.preferredWorkMode || undefined,
          preferredLocation: values.preferredLocation || undefined,
        },
      );
      setDone(result);
    } catch (caught) {
      if (caught instanceof RequestError) {
        setFormError(caught.message);
        const next: Partial<Record<keyof Values, string>> = {};
        for (const detail of caught.details) next[detail.field as keyof Values] = detail.message;
        setErrors(next);
        if (next.email || next.password || next.confirmPassword || next.phone) setStep(2);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4">
        {done.emailSent ? (
          <div className="flex items-start gap-3 rounded-xl border border-positive/25 bg-[#f0fdf4] px-4 py-3.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-positive/15 text-positive">
              <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
                <path
                  d="M3.2 8.4l3 3L12.8 4.8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <div className="text-[13px] leading-relaxed text-[#166534]">
              <p className="font-semibold">Check your college email</p>
              <p>
                We sent a verification link to{" "}
                <span className="font-semibold">{values.email}</span>. It expires in 30 minutes
                and opens once.
              </p>
            </div>
          </div>
        ) : (
          <Alert tone="error">
            <span className="font-semibold">Your account was created, but the verification email
            did not send.</span>{" "}
            <a href="/verify-email/resend" className="font-semibold underline">
              Request a new link
            </a>{" "}
            in a few minutes. If it keeps failing, contact the UniBridge team.
          </Alert>
        )}

        <ul className="space-y-2 text-[13px] text-slate-ink">
          <li>1. Verify your email from the link we sent.</li>
          <li>2. Your college confirms your Student ID from its roster.</li>
          <li>3. Sign in with your College ID, Student ID and password.</li>
        </ul>

        {done.devVerificationUrl ? (
          <div className="rounded-xl border border-dashed border-teal/50 bg-teal-tint/60 px-3.5 py-3">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
              Development preview
            </p>
            <p className="mt-1 text-[12px] text-slate-ink">
              No mail server is configured locally, so use this link:
            </p>
            <a
              href={done.devVerificationUrl}
              className="mt-1.5 inline-flex text-[12.5px] font-semibold break-all text-teal-deep underline"
            >
              {done.devVerificationUrl}
            </a>
          </div>
        ) : null}

        <Button variant="secondary" onClick={() => (window.location.href = "/login")}>
          Back to sign in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Stepper steps={["Your college", "Account security"]} current={step} />

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      {step === 1 ? (
        <div className="space-y-4">
          <TextField
            label="Full name"
            value={values.fullName}
            onChange={(event) => update("fullName", event.target.value)}
            placeholder="Riya Sharma"
            autoComplete="name"
            error={errors.fullName}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="College ID"
              value={values.collegeId}
              onChange={(event) => update("collegeId", event.target.value.toUpperCase())}
              placeholder="As issued by your college"
              hint="Only an approved college can be joined."
              error={errors.collegeId}
              maxLength={32}
              spellCheck={false}
              className="[&_input]:font-mono [&_input]:tracking-[0.08em]"
              required
            />
            <TextField
              label="Student ID"
              value={values.studentId}
              onChange={(event) => update("studentId", event.target.value)}
              placeholder="2024CS0147"
              error={errors.studentId}
              maxLength={32}
              spellCheck={false}
              required
            />
          </div>
          <SelectField
            label="Department"
            value={values.department}
            onChange={(event) => update("department", event.target.value)}
            error={errors.department}
            required
          >
            <option value="">Select department</option>
            {DEPARTMENTS.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </SelectField>
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <TextField
              label="Course"
              value={values.course}
              onChange={(event) => update("course", event.target.value)}
              placeholder="B.Tech Computer Science"
              error={errors.course}
              required
            />
            <SelectField
              label="Year of study"
              value={values.yearOfStudy}
              onChange={(event) => update("yearOfStudy", event.target.value)}
              error={errors.yearOfStudy}
              required
            >
              <option value="">Year</option>
              {YEARS_OF_STUDY.map((year) => (
                <option key={year} value={String(year)}>
                  Year {year}
                </option>
              ))}
            </SelectField>
          </div>

          <Button type="button" onClick={continueToStepTwo}>
            Continue
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <TextField
            label="College email"
            type="email"
            value={values.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder="riya.sharma@college.edu"
            autoComplete="email"
            inputMode="email"
            error={errors.email}
            hint="We verify this address before your first sign-in."
            required
          />
          <TextField
            label="Mobile number"
            type="tel"
            value={values.phone}
            onChange={(event) => update("phone", event.target.value)}
            placeholder="9876543210"
            autoComplete="tel"
            inputMode="tel"
            error={errors.phone}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Preferred job location"
              value={values.preferredLocation}
              onChange={(event) => update("preferredLocation", event.target.value)}
              placeholder="Kolkata"
              error={errors.preferredLocation}
            />
            <SelectField
              label="Work mode"
              value={values.preferredWorkMode}
              onChange={(event) => update("preferredWorkMode", event.target.value)}
              error={errors.preferredWorkMode}
            >
              <option value="">No preference</option>
              {WORK_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode.charAt(0) + mode.slice(1).toLowerCase()}
                </option>
              ))}
            </SelectField>
          </div>
          <PasswordField
            label="Password"
            value={values.password}
            onChange={(event) => update("password", event.target.value)}
            autoComplete="new-password"
            error={errors.password}
            hint={PASSWORD_HINT}
            required
          />
          <PasswordField
            label="Confirm password"
            value={values.confirmPassword}
            onChange={(event) => update("confirmPassword", event.target.value)}
            autoComplete="new-password"
            error={errors.confirmPassword}
            required
          />

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              className="w-auto px-4"
              onClick={() => setStep(1)}
              disabled={loading}
            >
              Back
            </Button>
            <Button type="submit" loading={loading}>
              {loading ? "Creating account…" : "Create student account"}
            </Button>
          </div>
        </div>
      )}

      <p className="text-center text-[13px] text-slate-ink">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-teal-deep hover:underline">
          Sign in
        </Link>
      </p>
      <p className="text-center text-[11px] leading-relaxed text-muted">
        By continuing you agree that your college can see your profile, resume and practice scores.
      </p>
    </form>
  );
}
