"use client";

import Link from "next/link";
import { useState } from "react";

import { Stepper } from "@/components/auth/stepper";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, SelectField, TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";
import { COLLEGE_TYPES, PASSWORD_HINT } from "@/lib/validation/auth";

type Values = {
  collegeName: string;
  collegeType: string;
  university: string;
  registrationNo: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  officialEmail: string;
  phone: string;
  website: string;
  contactPerson: string;
  contactDesignation: string;
  staffId: string;
  password: string;
  confirmPassword: string;
};

const initialValues: Values = {
  collegeName: "",
  collegeType: "",
  university: "",
  registrationNo: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  officialEmail: "",
  phone: "",
  website: "",
  contactPerson: "",
  contactDesignation: "",
  staffId: "",
  password: "",
  confirmPassword: "",
};

const stepOneFields: Array<keyof Values> = [
  "collegeName",
  "collegeType",
  "university",
  "registrationNo",
  "address",
  "city",
  "state",
  "pincode",
  "officialEmail",
  "phone",
];

export function CollegeRegisterForm() {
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
        "/api/v1/auth/register/college",
        {
          ...values,
          website: values.website || undefined,
        },
      );
      setDone(result);
    } catch (caught) {
      if (caught instanceof RequestError) {
        setFormError(caught.message);
        const next: Partial<Record<keyof Values, string>> = {};
        for (const detail of caught.details) next[detail.field as keyof Values] = detail.message;
        setErrors(next);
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
          <div className="flex items-start gap-3 rounded-xl border border-teal/25 bg-teal-tint px-4 py-3.5">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal/15 text-teal-deep">
              <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
                <path
                  d="M8 1.8l5 2v4.1c0 3-2.1 5.1-5 6.3-2.9-1.2-5-3.3-5-6.3V3.8l5-2z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
            </span>
            <div className="text-[13px] leading-relaxed text-teal-deep">
              <p className="font-semibold">Your college is in review</p>
              <p>
                We sent a verification link to {values.officialEmail}, then our team checks your
                affiliation details before activation.
              </p>
            </div>
          </div>
        ) : (
          <Alert tone="error">
            <span className="font-semibold">Your college was registered, but the verification
            email did not send.</span>{" "}
            <a href="/verify-email/resend" className="font-semibold underline">
              Request a new link
            </a>{" "}
            in a few minutes. If it keeps failing, contact the UniBridge team.
          </Alert>
        )}

        <ul className="space-y-2 text-[13px] text-slate-ink">
          <li>1. Verify the official college email.</li>
          <li>2. UniBridge issues your College ID (for example COL-7K2M9X) on approval.</li>
          <li>3. Sign in with that College ID, your Staff ID and password.</li>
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
      <Stepper steps={["College details", "Authorised person"]} current={step} />

      {formError ? <Alert tone="error">{formError}</Alert> : null}

      {step === 1 ? (
        <div className="space-y-4">
          <TextField
            label="College name"
            value={values.collegeName}
            onChange={(event) => update("collegeName", event.target.value)}
            placeholder="Calcutta Institute of Technology"
            error={errors.collegeName}
            autoComplete="organization"
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="College type"
              value={values.collegeType}
              onChange={(event) => update("collegeType", event.target.value)}
              error={errors.collegeType}
              required
            >
              <option value="">Select type</option>
              {COLLEGE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.charAt(0) + type.slice(1).toLowerCase()}
                </option>
              ))}
            </SelectField>
            <TextField
              label="University / affiliation"
              value={values.university}
              onChange={(event) => update("university", event.target.value)}
              placeholder="MAKAUT"
              error={errors.university}
              required
            />
          </div>
          <TextField
            label="Registration / affiliation number"
            value={values.registrationNo}
            onChange={(event) => update("registrationNo", event.target.value)}
            placeholder="AICTE-1-12345678"
            error={errors.registrationNo}
            spellCheck={false}
            required
          />
          <TextField
            label="Street address"
            value={values.address}
            onChange={(event) => update("address", event.target.value)}
            placeholder="12 Salt Lake Sector V"
            error={errors.address}
            autoComplete="street-address"
            required
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              label="City"
              value={values.city}
              onChange={(event) => update("city", event.target.value)}
              placeholder="Kolkata"
              error={errors.city}
              autoComplete="address-level2"
              required
            />
            <TextField
              label="State"
              value={values.state}
              onChange={(event) => update("state", event.target.value)}
              placeholder="West Bengal"
              error={errors.state}
              autoComplete="address-level1"
              required
            />
            <TextField
              label="PIN code"
              value={values.pincode}
              onChange={(event) => update("pincode", event.target.value)}
              placeholder="700091"
              inputMode="numeric"
              maxLength={6}
              error={errors.pincode}
              autoComplete="postal-code"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Official email"
              type="email"
              value={values.officialEmail}
              onChange={(event) => update("officialEmail", event.target.value)}
              placeholder="office@college.edu"
              error={errors.officialEmail}
              autoComplete="email"
              hint="Used to sign in and to verify the college."
              required
            />
            <TextField
              label="College phone"
              type="tel"
              value={values.phone}
              onChange={(event) => update("phone", event.target.value)}
              placeholder="033 4000 1234"
              error={errors.phone}
              autoComplete="tel"
              required
            />
          </div>
          <TextField
            label="Website (optional)"
            value={values.website}
            onChange={(event) => update("website", event.target.value)}
            placeholder="https://college.edu"
            error={errors.website}
            inputMode="url"
            spellCheck={false}
          />

          <Button type="button" onClick={continueToStepTwo}>
            Continue
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <TextField
            label="Authorised person"
            value={values.contactPerson}
            onChange={(event) => update("contactPerson", event.target.value)}
            placeholder="Nabanita Ghosh"
            error={errors.contactPerson}
            autoComplete="name"
            hint="The college admin who will own this account."
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Designation"
              value={values.contactDesignation}
              onChange={(event) => update("contactDesignation", event.target.value)}
              placeholder="Registrar"
              error={errors.contactDesignation}
              required
            />
            <TextField
              label="Your Staff ID"
              value={values.staffId}
              onChange={(event) => update("staffId", event.target.value)}
              placeholder="EMP-1042"
              error={errors.staffId}
              hint="Employee number used at sign-in."
              spellCheck={false}
              required
            />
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
              {loading ? "Submitting…" : "Register college"}
            </Button>
          </div>

          <p className="rounded-xl bg-mist px-3.5 py-3 text-[12px] leading-relaxed text-slate-ink">
            Colleges are verified by the UniBridge team before activation. Your College ID is issued
            only after approval, so nobody can sign in with it before then.
          </p>
        </div>
      )}

      <p className="text-center text-[13px] text-slate-ink">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-teal-deep hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
