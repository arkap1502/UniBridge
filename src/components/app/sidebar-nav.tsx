"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cx } from "@/lib/cx";

export type NavEntry = {
  label: string;
  href?: string;
  /** Routes that should light this item up (defaults to href). */
  match?: readonly string[];
};

export function SidebarNav({ items }: { items: readonly NavEntry[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex flex-col gap-[10px]">
      {items.map((item) => {
        const prefixes = item.match ?? (item.href ? [item.href] : []);
        const active = prefixes.some(
          (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
        );
        const className = cx(
          "flex h-[46px] items-center rounded-full px-[26px] text-[14.7px] whitespace-nowrap",
          active ? "bg-teal font-bold text-white" : "text-white",
        );

        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx(className, !active && "hover:bg-white/5")}
          >
            {item.label}
          </Link>
        ) : (
          <span key={item.label} aria-disabled="true" className={cx(className, "cursor-default")}>
            {item.label}
          </span>
        );
      })}
    </nav>
  );
}
