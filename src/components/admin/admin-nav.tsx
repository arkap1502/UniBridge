"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { Brand } from "@/components/brand";
import { Icon } from "@/components/app/icons";
import type { NavGroup, NavItem } from "@/components/app/app-nav";
import { RequestError, postJson } from "@/lib/client/api";
import { cx } from "@/lib/cx";

function isActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function NavList({
  groups,
  pathname,
  onNavigate,
}: {
  groups: readonly NavGroup[];
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-5">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-2 text-[10px] font-semibold tracking-[0.16em] text-white/30 uppercase">
            {group.label}
          </p>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "group flex h-10 items-center gap-2.5 rounded-xl px-3 text-[13.5px] transition",
                      active
                        ? "bg-teal font-semibold text-white shadow-rail"
                        : "font-medium text-white/60 hover:bg-white/[0.07] hover:text-white",
                    )}
                  >
                    <Icon
                      name={item.icon}
                      className={cx("h-[18px] w-[18px]", active ? "text-white" : "text-white/45")}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminSignOut({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await postJson("/api/v1/admin/auth/logout");
      router.push("/admin/login");
      router.refresh();
    } catch (caught) {
      if (caught instanceof RequestError) {
        // A failed sign-out must not trap the user in the portal.
        router.push("/admin/login");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className={cx(
        "rounded-lg border font-semibold transition disabled:opacity-50",
        compact
          ? "border-white/15 px-2.5 py-1 text-[11.5px] text-white/70 hover:bg-white/10"
          : "border-white/15 px-3 py-1.5 text-[12px] text-white/70 hover:bg-white/10",
      )}
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}

export function AdminNav({
  groups,
  name,
  email,
  roleLabel,
  scopeLabel,
  initials,
}: {
  groups: readonly NavGroup[];
  name: string;
  email: string;
  roleLabel: string;
  scopeLabel: string;
  initials: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const identity = (
    <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal text-[12px] font-bold text-white">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-white">{name}</p>
          <p className="truncate text-[10.5px] text-white/45">{roleLabel}</p>
        </div>
        <AdminSignOut compact />
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden shrink-0 flex-col bg-ink px-3.5 py-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[264px]">
        <div className="px-2.5">
          <Brand tone="light" />
        </div>

        <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-teal">
            <Icon name="shield" className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold text-white/85">{scopeLabel}</p>
            <p className="truncate text-[10.5px] text-white/40">{roleLabel}</p>
          </div>
        </div>

        <div className="mt-6 flex-1 overflow-y-auto pr-0.5">
          <NavList groups={groups} pathname={pathname} />
        </div>

        <div className="mt-4">{identity}</div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 bg-ink px-4 sm:px-6 lg:hidden">
        <Brand tone="light" />
        <div className="flex items-center gap-2">
          <span role="status" className="hidden text-[11.5px] text-white/45 sm:block">
            {roleLabel}
          </span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open admin navigation"
            aria-expanded={open}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-white"
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close admin navigation"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-night/70 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 flex w-[282px] flex-col bg-ink px-4 py-5 shadow-2xl">
            <div className="flex items-center justify-between px-1">
              <Brand tone="light" />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close admin navigation"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 px-1 text-[11px] text-white/40">{email}</p>
            <div className="mt-5 flex-1 overflow-y-auto">
              <NavList groups={groups} pathname={pathname} onNavigate={() => setOpen(false)} />
            </div>
            {identity}
          </div>
        </div>
      ) : null}
    </>
  );
}
