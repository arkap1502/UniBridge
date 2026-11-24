import { cx } from "@/lib/cx";

export function Stepper({
  steps,
  current,
}: {
  steps: [string, string];
  current: 1 | 2;
}) {
  return (
    <ol className="mb-5 flex items-center gap-3" aria-label="Progress">
      {steps.map((label, index) => {
        const number = (index + 1) as 1 | 2;
        const active = number === current;
        const done = number < current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              aria-current={active ? "step" : undefined}
              className={cx(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition",
                active
                  ? "bg-teal text-white"
                  : done
                    ? "bg-teal-tint text-teal-deep"
                    : "bg-mist text-muted ring-1 ring-line",
              )}
            >
              {done ? (
                <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3 w-3">
                  <path
                    d="M3.5 8.4l3 3L12.5 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                number
              )}
            </span>
            <span
              className={cx(
                "text-[12px] font-semibold tracking-tight",
                active ? "text-ink" : "text-slate-ink",
              )}
            >
              {label}
            </span>
            {index === 0 ? <span className="ml-1 h-px flex-1 bg-line" aria-hidden="true" /> : null}
          </li>
        );
      })}
    </ol>
  );
}
