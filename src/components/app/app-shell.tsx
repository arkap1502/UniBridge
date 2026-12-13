import type { IconName } from "@/components/app/icons";
import { Icon } from "@/components/app/icons";
import { PreviewRoleSwitch } from "@/components/app/preview-role-switch";
import { AppNav, type NavGroup, type NavViewer } from "@/components/app/app-nav";
import type { Viewer } from "@/lib/viewer";
import { cx } from "@/lib/cx";

const studentNav: readonly NavGroup[] = [
  {
    label: "Study",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "home" },
      { label: "Resume", href: "/resume", icon: "resume" },
      { label: "Daily test", href: "/daily-test", icon: "clipboard", badge: "1" },
      { label: "Progress", href: "/progress", icon: "chart" },
      { label: "Learn", href: "/learn", icon: "bookOpen" },
    ],
  },
  {
    label: "Campus",
    items: [
      { label: "Library", href: "/library", icon: "library" },
      { label: "Meet", href: "/meet", icon: "video" },
      { label: "Announcements", href: "/announcements", icon: "bell" },
    ],
  },
  {
    label: "Career",
    items: [
      { label: "Jobs", href: "/jobs", icon: "briefcase", match: ["/jobs", "/companies"] },
      { label: "Saved jobs", href: "/jobs/saved", icon: "star" },
      { label: "Applications", href: "/applications", icon: "clipboard" },
      { label: "Job alerts", href: "/jobs/alerts", icon: "bell" },
      { label: "Job preferences", href: "/jobs/preferences", icon: "sliders" },
    ],
  },
  {
    label: "Career plan",
    items: [
      { label: "Career dashboard", href: "/career", icon: "target" },
      { label: "Career roles", href: "/career/roles", icon: "building" },
      { label: "Roadmap", href: "/career/roadmap", icon: "layers" },
      { label: "Skills", href: "/career/skills", icon: "chart" },
      { label: "Career insights", href: "/career/insights", icon: "trending" },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Profile", href: "/profile", icon: "idCard" },
      { label: "Notifications", href: "/notifications", icon: "bell" },
      { label: "Privacy", href: "/privacy", icon: "shield" },
    ],
  },
];

const collegeNav: readonly NavGroup[] = [
  {
    label: "Institution",
    items: [
      { label: "Overview", href: "/college", icon: "pie" },
      { label: "Students", href: "/college/students", icon: "users" },
      { label: "Analytics", href: "/college/analytics", icon: "chart" },
      { label: "Videos", href: "/college/videos", icon: "video" },
    ],
  },
  {
    label: "Operations",
    items: [
      { label: "Library", href: "/library", icon: "library" },
      { label: "Meet", href: "/meet", icon: "video" },
      { label: "Placements", href: "/college/placements", icon: "briefcase" },
      { label: "Verifications", href: "/college/verifications", icon: "checkCircle", badge: "3" },
      { label: "Announcements", href: "/college/announcements", icon: "bell" },
      { label: "Staff", href: "/college/staff", icon: "idCard" },
    ],
  },
];

function roleLabel(viewer: Viewer): string {
  if (viewer.context.staff?.designation) return viewer.context.staff.designation;
  if (viewer.isStaff) return "College staff";
  if (viewer.context.student) return `${viewer.context.student.course ?? "Student"} · Student`;
  return "Student";
}

export function AppShell({ viewer, children }: { viewer: Viewer; children: React.ReactNode }) {
  const groups = viewer.isStaff ? collegeNav : studentNav;
  const navViewer: NavViewer = {
    name: viewer.name,
    initials: viewer.initials,
    roleLabel: roleLabel(viewer),
    collegeName: viewer.context.college?.name ?? "UniBridge",
    collegeCode: viewer.context.college?.code ?? null,
    isStaff: viewer.isStaff,
  };

  return (
    <div className="min-h-dvh bg-mist lg:flex">
      <AppNav groups={groups} viewer={navViewer} />

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1080px] px-5 pt-7 pb-16 sm:px-8 sm:pt-9">
          {viewer.preview ? (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber/40 bg-amber-tint/70 px-4 py-2.5">
              <p className="text-[12px] leading-relaxed text-[#92400e]">
                <strong className="font-semibold">Design preview.</strong> Sign-in is detached on
                this machine, so sample data is shown.
              </p>
              <PreviewRoleSwitch current={viewer.isStaff ? "college" : "student"} />
            </div>
          ) : null}
          {viewer.context.restrictedReason ? (
            <div className="mb-6 rounded-xl border border-amber/40 bg-amber-tint/70 px-4 py-3 text-[12.5px] text-[#92400e]">
              <strong className="font-semibold">Approval pending.</strong>{" "}
              {viewer.context.restrictedReason === "COLLEGE_APPROVAL"
                ? "Your college is still being verified."
                : "Your college has not confirmed your enrolment yet."}{" "}
              Some features stay locked until then.
            </div>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  initials,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  initials?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 text-[10.5px] font-semibold tracking-[0.16em] text-teal-deep uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[25px] leading-[1.15] font-bold tracking-tight text-ink sm:text-[27px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-[560px] text-[13px] leading-relaxed text-slate-ink">
            {description}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2.5">
        {actions}
        {initials ? (
          <span
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal text-[13px] font-bold text-white ring-4 ring-white"
          >
            {initials}
          </span>
        ) : null}
      </div>
    </header>
  );
}

/** Section heading used between stacked blocks on a long page. */
export function SectionHeading({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("mb-3 flex items-end justify-between gap-4", className)}>
      <div>
        <h2 className="text-[15px] font-bold tracking-tight text-ink">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-[12px] text-slate-ink">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/** Small inline metric row, e.g. "Streak · 12 days". */
export function MetaItem({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-ink">
      <Icon name={icon} className="h-3.5 w-3.5 text-muted" />
      {children}
    </span>
  );
}
