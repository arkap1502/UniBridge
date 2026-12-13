import Link from "next/link";

import { Icon, type IconName } from "@/components/app/icons";
import { cx } from "@/lib/cx";

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/career", label: "Dashboard", icon: "home" },
  { href: "/career/roles", label: "Career roles", icon: "briefcase" },
  { href: "/career/roadmap", label: "Roadmap", icon: "target" },
  { href: "/career/skills", label: "Skills", icon: "layers" },
  { href: "/career/insights", label: "Insights", icon: "trending" },
  { href: "/career/profile", label: "Career profile", icon: "idCard" },
];

/** Secondary navigation shared by every career screen. */
export function CareerTabs({ active }: { active: string }) {
  return (
    <nav
      aria-label="Career intelligence"
      className="-mx-1 mt-5 flex gap-1 overflow-x-auto border-b border-line pb-px"
    >
      {TABS.map((tab) => {
        const isActive = active === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cx(
              "inline-flex shrink-0 items-center gap-1.5 rounded-t-lg px-3 py-2 text-[12px] font-semibold transition",
              isActive
                ? "border-b-2 border-teal text-teal-deep"
                : "border-b-2 border-transparent text-slate-ink hover:text-ink",
            )}
          >
            <Icon name={tab.icon} className="h-3.5 w-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Small labelled figure used across the career screens. */
export function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-line-soft bg-white px-3 py-2.5">
      <p className="text-[10px] font-semibold tracking-[0.08em] text-slate-ink uppercase">{label}</p>
      <p className="tabular mt-1 text-[18px] leading-none font-bold text-ink">{value}</p>
      {hint ? <p className="mt-1 text-[10.5px] leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}
