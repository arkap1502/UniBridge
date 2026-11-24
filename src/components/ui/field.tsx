"use client";

import { useId, useState, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";

import { cx } from "@/lib/cx";

const controlBase =
  "block h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink shadow-[0_1px_1px_rgba(18,32,58,0.03)] transition outline-none placeholder:text-muted hover:border-[#cbd5e1] focus:border-teal focus:ring-4 focus:ring-teal/15 aria-invalid:border-danger aria-invalid:focus:border-danger aria-invalid:focus:ring-danger/15 disabled:cursor-not-allowed disabled:bg-mist disabled:text-slate-ink";

type FieldShellProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  trailingLabel?: React.ReactNode;
};

function FieldShell({ id, label, hint, error, children, className, trailingLabel }: FieldShellProps) {
  return (
    <div className={cx("space-y-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-semibold tracking-[0.01em] text-ink">
          {label}
        </label>
        {trailingLabel}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-xs font-medium text-danger">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0">
            <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 4.6v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="8" cy="11.2" r="0.85" fill="currentColor" />
          </svg>
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-ink">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  className,
  trailingLabel,
  ...props
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  trailingLabel?: React.ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      className={className}
      trailingLabel={trailingLabel}
    >
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={controlBase}
      />
    </FieldShell>
  );
}

export function PasswordField({
  label,
  hint,
  error,
  className,
  trailingLabel,
  ...props
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  trailingLabel?: React.ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const [visible, setVisible] = useState(false);

  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      className={className}
      trailingLabel={trailingLabel}
    >
      <div className="relative">
        <input
          {...props}
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(controlBase, "pr-11")}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-ink transition hover:text-ink focus-visible:text-ink"
        >
          {visible ? (
            <svg viewBox="0 0 20 20" aria-hidden="true" className="h-[18px] w-[18px]">
              <path
                d="M3 3l14 14M8.4 8.6a2.2 2.2 0 003.1 3.1M6.5 6.2A8.6 8.6 0 012 10s2.8 4.6 8 4.6c1.4 0 2.6-.4 3.7-1M11.6 5.6c1.9.5 3.5 1.6 4.4 2.6 1 1.2 2 1.8 2 1.8s-2.8 4.6-8 4.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 20 20" aria-hidden="true" className="h-[18px] w-[18px]">
              <path
                d="M2 10s2.8-4.6 8-4.6S18 10 18 10s-2.8 4.6-8 4.6S2 10 2 10z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="10" cy="10" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          )}
        </button>
      </div>
    </FieldShell>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <FieldShell id={id} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        <select
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(controlBase, "appearance-none pr-10", !props.value && "text-muted")}
        >
          {children}
        </select>
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3.5 my-auto h-4 w-4 text-slate-ink"
        >
          <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
    </FieldShell>
  );
}
