import { cx } from "@/lib/cx";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label="UniBridge"
      className={cx("h-9 w-9 shrink-0", className)}
    >
      <rect width="40" height="40" rx="11" fill="#0EA5A4" />
      <path
        d="M8.5 25.5h23"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity="0.95"
      />
      <path
        d="M9.5 24.5c0-6.2 4.7-10.5 10.5-10.5s10.5 4.3 10.5 10.5"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M14 24.5v-4.1M20 24.5v-6.6M26 24.5v-4.1"
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  );
}

export function Brand({
  className,
  tone = "ink",
  size = "md",
}: {
  className?: string;
  tone?: "ink" | "light";
  size?: "md" | "lg";
}) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <BrandMark className={size === "lg" ? "h-10 w-10" : "h-9 w-9"} />
      <span
        className={cx(
          "font-semibold tracking-tight",
          size === "lg" ? "text-[22px]" : "text-[19px]",
          tone === "light" ? "text-white" : "text-ink",
        )}
      >
        Uni<span className={tone === "light" ? "text-teal" : "text-teal-deep"}>Bridge</span>
      </span>
    </span>
  );
}
