import { cx } from "@/lib/cx";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl text-[15px] font-semibold transition focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-70";

const variants = {
  primary:
    "h-11 w-full bg-teal text-white shadow-[0_14px_30px_-18px_rgba(14,165,164,0.95)] hover:bg-teal-deep focus-visible:ring-teal/30",
  secondary:
    "h-11 w-full border border-line bg-white text-ink hover:border-[#cbd5e1] hover:bg-mist focus-visible:ring-ink/10",
  ghost: "h-9 px-3 text-ink hover:bg-mist focus-visible:ring-ink/10",
} as const;

export function Button({
  variant = "primary",
  loading = false,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      className={cx(base, variants[variant], className)}
    >
      {loading ? (
        <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 animate-spin">
          <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.25" />
          <path d="M17.5 10A7.5 7.5 0 0010 2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : null}
      {children}
    </button>
  );
}
