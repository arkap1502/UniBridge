import { SidebarNav, type NavEntry } from "@/components/app/sidebar-nav";
import { SignOutButton } from "@/components/app/sign-out-button";
import type { Viewer } from "@/lib/viewer";

/** Nav lists exactly as they appear in the deck (student and college). */
const studentNav: readonly NavEntry[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Resume" },
  { label: "Daily test" },
  { label: "Progress" },
  { label: "Learn" },
  { label: "Library", href: "/library" },
  { label: "Jobs", href: "/jobs", match: ["/jobs", "/applications"] },
  { label: "Privacy" },
];

const collegeNav: readonly NavEntry[] = [
  { label: "Overview", href: "/college" },
  { label: "Students" },
  { label: "Analytics" },
  { label: "Videos" },
  { label: "Library", href: "/library" },
  { label: "Placements" },
  { label: "Verifications" },
  { label: "Staff" },
];

export function AppShell({
  viewer,
  children,
}: {
  viewer: Viewer;
  children: React.ReactNode;
}) {
  const items = viewer.isStaff ? collegeNav : studentNav;

  return (
    <div className="min-h-dvh bg-mist lg:flex">
      <aside className="flex w-full shrink-0 flex-col bg-ink px-[15px] py-[28px] lg:sticky lg:top-0 lg:h-dvh lg:w-[243px]">
        <p className="px-[17px] text-[21.3px] font-bold tracking-tight text-white">
          UniBridge
        </p>
        <div className="mt-[30px]">
          <SidebarNav items={items} />
        </div>
        <div className="mt-[28px] flex items-center justify-between gap-3 px-[17px] lg:mt-auto lg:justify-start">
          <span className="text-[12px] text-white/45">
            {viewer.context.college?.name ?? "UniBridge"}
          </span>
          <SignOutButton onDark />
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-6 pt-7 pb-12 sm:px-8">
        <div className="mx-auto w-full max-w-[943px]">
          {viewer.preview ? (
            <div className="mb-5 rounded-xl border border-amber/50 bg-amber-tint/70 px-4 py-2.5 text-[12.5px] leading-relaxed text-[#92400e]">
              <strong className="font-semibold">Design preview.</strong> Sign-in is detached
              on this machine, so a sample student is shown.
            </div>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}

export function PageHeader({ title, initials }: { title: string; initials: string }) {
  return (
    <header className="flex items-start justify-between gap-[24px]">
      <h1 className="text-[26.7px] leading-[1.2] font-bold tracking-tight text-ink">
        {title}
      </h1>
      <span
        aria-hidden="true"
        className="flex h-[53.8px] w-[53.8px] shrink-0 items-center justify-center rounded-full bg-teal text-[14.7px] font-bold text-white"
      >
        {initials}
      </span>
    </header>
  );
}
