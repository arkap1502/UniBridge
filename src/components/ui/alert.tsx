import { cx } from "@/lib/cx";

const tones = {
  error: "border-danger/25 bg-danger-tint text-[#991b1b]",
  success: "border-positive/25 bg-[#f0fdf4] text-[#166534]",
  info: "border-teal/25 bg-teal-tint text-teal-deep",
} as const;

export function Alert({
  tone = "error",
  children,
  className,
}: {
  tone?: keyof typeof tones;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx("flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed", tones[tone], className)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0">
        {tone === "success" ? (
          <path d="M3 8.5l3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <>
            <circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 4.5v4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="8" cy="11.2" r="0.85" fill="currentColor" />
          </>
        )}
      </svg>
      <div className="font-medium">{children}</div>
    </div>
  );
}
