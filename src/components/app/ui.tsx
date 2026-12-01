import Link from "next/link";

import { Icon, type IconName } from "@/components/app/icons";
import { cx } from "@/lib/cx";

const tones = {
  green: "bg-[#dcfce7] text-[#15803d]",
  blue: "bg-[#dbeafe] text-[#1d4ed8]",
  amber: "bg-[#fef3c7] text-[#b45309]",
  grey: "bg-line-soft text-slate-ink",
  teal: "bg-teal-tint text-teal-deep",
  red: "bg-danger-tint text-danger",
} as const;

export type Tone = keyof typeof tones;

export function Badge({
  tone = "grey",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusTone: Record<string, { tone: Tone; dot: string }> = {
  Shortlisted: { tone: "green", dot: "bg-positive" },
  Interview: { tone: "blue", dot: "bg-[#1d4ed8]" },
  Applied: { tone: "grey", dot: "bg-slate-ink" },
  Offered: { tone: "teal", dot: "bg-teal" },
  Rejected: { tone: "red", dot: "bg-danger" },
  "In stock": { tone: "green", dot: "bg-positive" },
  "Low stock": { tone: "amber", dot: "bg-amber" },
  "Out of stock": { tone: "red", dot: "bg-danger" },
  Active: { tone: "green", dot: "bg-positive" },
  Pending: { tone: "amber", dot: "bg-amber" },
  Overdue: { tone: "red", dot: "bg-danger" },
  "On track": { tone: "green", dot: "bg-positive" },
  "Placement ready": { tone: "teal", dot: "bg-teal" },
  "Needs help": { tone: "amber", dot: "bg-amber" },
  "Pending verification": { tone: "amber", dot: "bg-amber" },
  Published: { tone: "green", dot: "bg-positive" },
  Draft: { tone: "grey", dot: "bg-slate-ink" },
  Ended: { tone: "red", dot: "bg-danger" },
  Verified: { tone: "green", dot: "bg-positive" },
  "In review": { tone: "blue", dot: "bg-[#1d4ed8]" },
  Joined: { tone: "green", dot: "bg-positive" },
  Withdrawn: { tone: "grey", dot: "bg-slate-ink" },
  Open: { tone: "green", dot: "bg-positive" },
  Closed: { tone: "grey", dot: "bg-slate-ink" },
  Expired: { tone: "amber", dot: "bg-amber" },
};

/** API enums arrive as UPPER_SNAKE; screens show them as short labels. */
const statusLabels: Record<string, string> = {
  IN_STOCK: "In stock",
  OUT_OF_STOCK: "Out of stock",
  PENDING: "Pending",
  READY: "Ready",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  NEEDS_HELP: "Needs help",
  ON_TRACK: "On track",
  PLACEMENT_READY: "Placement ready",
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview",
  OFFERED: "Offered",
  JOINED: "Joined",
  WITHDRAWN: "Withdrawn",
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const label = statusLabels[status] ?? status;
  const entry = statusTone[label] ?? { tone: "grey" as Tone, dot: "bg-slate-ink" };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap",
        tones[entry.tone],
        className,
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", entry.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}

/** Kept for the older pages that still print a coloured dot plus label. */
export function StatusText({ status }: { status: string }) {
  return <StatusPill status={status} />;
}

export function Panel({
  className,
  children,
  padded = true,
}: {
  className?: string;
  children: React.ReactNode;
  padded?: boolean;
}) {
  return <section className={cx("app-card", padded && "p-5", className)}>{children}</section>;
}

export function PanelHeader({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: IconName;
  className?: string;
}) {
  return (
    <div className={cx("flex items-start justify-between gap-4", className)}>
      <div className="flex min-w-0 items-start gap-2.5">
        {icon ? (
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-tint text-teal-deep">
            <Icon name={icon} className="h-4 w-4" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-[14.5px] font-bold tracking-tight text-ink">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-[12px] leading-relaxed text-slate-ink">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "teal",
  trend,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: IconName;
  tone?: "teal" | "amber" | "blue" | "ink";
  trend?: { direction: "up" | "down" | "flat"; label: string };
}) {
  const surface = {
    teal: "bg-teal-tint text-teal-deep",
    amber: "bg-amber-tint text-[#b45309]",
    blue: "bg-[#dbeafe] text-[#1d4ed8]",
    ink: "bg-line-soft text-ink",
  }[tone];

  return (
    <div className="app-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11.5px] font-semibold tracking-[0.06em] text-slate-ink uppercase">
          {label}
        </p>
        {icon ? (
          <span className={cx("flex h-8 w-8 items-center justify-center rounded-lg", surface)}>
            <Icon name={icon} className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <p className="tabular mt-2.5 text-[26px] leading-none font-bold tracking-tight text-ink">
        {value}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        {trend ? (
          <span
            className={cx(
              "inline-flex items-center gap-1 text-[11.5px] font-semibold",
              trend.direction === "down" ? "text-danger" : "text-positive",
            )}
          >
            <Icon
              name="trending"
              className={cx("h-3.5 w-3.5", trend.direction === "down" && "-scale-y-100")}
            />
            {trend.label}
          </span>
        ) : null}
        {hint ? <span className="text-[11.5px] text-slate-ink">{hint}</span> : null}
      </div>
    </div>
  );
}

export function Progress({
  value,
  tone = "teal",
  className,
  height = "h-2",
}: {
  value: number;
  tone?: "teal" | "amber" | "blue" | "ink" | "positive";
  className?: string;
  height?: string;
}) {
  const fill = {
    teal: "bg-teal",
    amber: "bg-amber",
    blue: "bg-[#3b82f6]",
    ink: "bg-ink",
    positive: "bg-positive",
  }[tone];

  return (
    <div
      className={cx("overflow-hidden rounded-full bg-line", height, className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cx("h-full rounded-full transition-[width] duration-500", fill)}
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  );
}

export function Avatar({
  initials,
  size = "md",
  tone = "teal",
  className,
}: {
  initials: string;
  size?: "sm" | "md" | "lg";
  tone?: "teal" | "ink" | "amber";
  className?: string;
}) {
  const sizing = {
    sm: "h-8 w-8 text-[11px]",
    md: "h-10 w-10 text-[13px]",
    lg: "h-14 w-14 text-[16px]",
  }[size];
  const palettes = {
    teal: "bg-teal text-white",
    ink: "bg-ink text-white",
    amber: "bg-amber-tint text-[#92400e] ring-1 ring-amber/40",
  }[tone];

  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight",
        sizing,
        palettes,
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function EmptyState({
  icon = "sparkles",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-mist/60 px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-teal-deep ring-1 ring-line">
        <Icon name={icon} />
      </span>
      <p className="mt-3 text-[13.5px] font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mt-1 max-w-[320px] text-[12.5px] leading-relaxed text-slate-ink">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Table({
  head,
  rows,
  className,
  caption,
}: {
  head: React.ReactNode[];
  rows: React.ReactNode[][];
  className?: string;
  caption?: string;
}) {
  return (
    <div className={cx("overflow-x-auto", className)}>
      <table className="w-full min-w-[620px] border-collapse text-left">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-line">
            {head.map((cell, index) => (
              <th
                key={index}
                scope="col"
                className="px-4 py-2.5 text-[11px] font-semibold tracking-[0.06em] text-slate-ink uppercase"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="transition-colors hover:bg-mist/70">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-3 text-[13px] text-ink">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FilterPills({
  items,
  active,
}: {
  items: readonly { label: string; count?: number }[];
  active?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {items.map((item) => {
        const isActive = item.label === active;
        return (
          <span
            key={item.label}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold",
              isActive
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-slate-ink",
            )}
          >
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={cx(
                  "rounded-full px-1.5 text-[10.5px]",
                  isActive ? "bg-white/15 text-white" : "bg-mist text-slate-ink",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

/** Ghost-style action used inside panels and table rows. */
export function ActionLink({
  href,
  children,
  icon,
  tone = "quiet",
}: {
  href: string;
  children: React.ReactNode;
  icon?: IconName;
  tone?: "quiet" | "primary" | "ink";
}) {
  const palette = {
    quiet: "border border-line bg-white text-ink hover:border-teal/50 hover:text-teal-deep",
    primary: "bg-teal text-white hover:bg-teal-deep",
    ink: "bg-ink text-white hover:bg-ink-soft",
  }[tone];

  return (
    <Link
      href={href}
      className={cx(
        "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold transition",
        palette,
      )}
    >
      {icon ? <Icon name={icon} className="h-3.5 w-3.5" /> : null}
      {children}
    </Link>
  );
}

/** The white "select"-looking field the deck uses for Sort by and Resume. */
export function FauxSelect({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between gap-2 rounded-xl border border-line bg-white px-3.5 text-[13px] font-medium text-ink">
      <span className="truncate">{children}</span>
      <Icon name="chevronRight" className="h-4 w-4 rotate-90 text-muted" />
    </div>
  );
}
