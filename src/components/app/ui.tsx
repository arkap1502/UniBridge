import { cx } from "@/lib/cx";

const tones = {
  green: "bg-[#DCFCE7] text-[#16A34A]",
  blue: "bg-[#DBEAFE] text-[#1D4ED8]",
  amber: "bg-[#FEF3C7] text-[#B45309]",
  grey: "bg-line text-slate-ink",
} as const;

export type Tone = keyof typeof tones;

export function Badge({
  tone,
  className,
  children,
}: {
  tone: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cx(
        "inline-flex h-[30.7px] items-center justify-center rounded-full px-[14px] text-[13.3px] font-bold whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusColors: Record<string, string> = {
  Shortlisted: "#16A34A",
  Interview: "#1D4ED8",
  Applied: "#64748B",
  "In stock": "#16A34A",
  "Out of stock": "#DC2626",
  "Low stock": "#D97706",
};

export function StatusText({ status }: { status: string }) {
  return (
    <span style={{ color: statusColors[status] ?? "#64748B" }}>● {status}</span>
  );
}

/** White panel used for every card, table block and side panel in the deck. */
export function Panel({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cx("rounded-[16px] border border-[#94A3B8]/50 bg-white", className)}
    >
      {children}
    </section>
  );
}

export function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[13px] border border-[#94A3B8]/50 bg-white px-[23px] pt-[15px] pb-[16px]">
      <p className="text-[29.3px] leading-[1.15] font-bold text-ink">{value}</p>
      <p className="mt-[10px] text-[13.3px] text-slate-ink">{label}</p>
    </div>
  );
}

/** The white "select"-looking field the deck uses for Sort by and Resume. */
export function FauxSelect({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[51.2px] items-center rounded-[10px] border border-[#CBD5E1] bg-white px-[18px] text-[14.7px] text-[#94A3B8]">
      {children}
    </div>
  );
}
