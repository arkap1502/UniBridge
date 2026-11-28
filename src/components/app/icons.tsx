import { cx } from "@/lib/cx";

/** A single stroked icon set so every screen shares one visual language. */
const paths = {
  home: <path d="M3.5 10.2 12 3.5l8.5 6.7V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z" />,
  resume: (
    <>
      <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" />
      <path d="M14 3.5v5h5M8.5 13h7M8.5 16.5h4.5" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5.5" y="4.5" width="13" height="16" rx="2" />
      <path d="M9 3.5h6v3H9zM9 11h6M9 15h4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4M4 20h16" />
      <rect x="8" y="11" width="3" height="6" rx="0.5" />
      <rect x="14" y="7" width="3" height="10" rx="0.5" />
    </>
  ),
  bookOpen: (
    <>
      <path d="M12 6.5C10.5 5 8.2 4.3 4 4.5v13c4.2-.2 6.5.5 8 2 1.5-1.5 3.8-2.2 8-2v-13c-4.2-.2-6.5.5-8 2z" />
      <path d="M12 6.5v13" />
    </>
  ),
  library: (
    <>
      <path d="M4 9.2 12 4l8 5.2" />
      <path d="M6 9.5v8M10 9.5v8M14 9.5v8M18 9.5v8" />
      <path d="M3 19.5h18" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2" />
      <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12h17" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 19 6v6c0 4.2-3 7.3-7 8.5-4-1.2-7-4.3-7-8.5V6z" />
      <path d="M9.2 12.2l2 2 3.6-3.8" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c0-3.4 2.5-5.5 5.5-5.5s5.5 2.1 5.5 5.5" />
      <path d="M16 5.8a3.2 3.2 0 0 1 0 6.1M17.4 14.4c2 .6 3.1 2.3 3.1 5.1" />
    </>
  ),
  pie: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 12V3.5M12 12l7 4.8" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="6" width="12.5" height="12" rx="2" />
      <path d="M15.5 10.5 21 7.5v9l-5.5-3" />
    </>
  ),
  videoOff: (
    <>
      <rect x="3" y="6" width="12.5" height="12" rx="2" />
      <path d="M15.5 10.5 21 7.5v9l-5.5-3" />
      <path d="M3.5 3.5 20.5 20.5" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="10.5" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
    </>
  ),
  micOff: (
    <>
      <path d="M15 5.5a3 3 0 0 0-6 0v6.2" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 10.2 4.6M18.5 11.5a6.6 6.6 0 0 1-.4 2.2" />
      <path d="M12 18v3M8.5 21h7M3.5 3.5 20.5 20.5" />
    </>
  ),
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.2 12.3 11 15l5-5.3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  download: (
    <>
      <path d="M12 4v11M8 11.5 12 15.5l4-4M5 19.5h14" />
    </>
  ),
  upload: (
    <>
      <path d="M12 16.5v-11M7.5 9.5 12 5l4.5 4.5M5 19.5h14" />
    </>
  ),
  arrowRight: <path d="M4.5 12h15M14 6.5 19.5 12 14 17.5" />,
  arrowUpRight: <path d="M7 17 17 7M9 7h8v8" />,
  calendar: (
    <>
      <rect x="3.5" y="5.5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9z" />
      <path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </>
  ),
  star: <path d="M12 4l2.5 5.2 5.5.8-4 3.9 1 5.6-5-2.8-5 2.8 1-5.6-4-3.9 5.5-.8z" />,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3.6 6.8 12 12.5l8.4-5.7" />
    </>
  ),
  graduation: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14z" />
      <path d="M6.5 11.6V16c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.4M21.5 9.5v5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9.5" r="5.5" />
      <path d="M8.6 14.4 7 21l5-2.6L17 21l-1.6-6.6" />
    </>
  ),
  play: <path d="M8.5 6.5 17.5 12l-9 5.5z" />,
  chevronRight: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  check: <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  bell: (
    <>
      <path d="M17.5 10a5.5 5.5 0 1 0-11 0c0 5-2 6.5-2 6.5h15s-2-1.5-2-6.5" />
      <path d="M10 19.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  trending: <path d="M3.5 17 9 11.5l4 4 7.5-8M15 7.5h5.5V13" />,
  idCard: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <circle cx="8.5" cy="11" r="2" />
      <path d="M5.5 16c0-1.6 1.4-2.6 3-2.6s3 1 3 2.6M14 10h4M14 13.5h3" />
    </>
  ),
  flame: (
    <path d="M12 3.5s5.5 4 5.5 9a5.5 5.5 0 1 1-11 0c0-2.5 1.5-4.5 3-5.5 0 2 1 3 2 3.5.5-2.5.5-4.5.5-7z" />
  ),
  building: (
    <>
      <rect x="4" y="4" width="10" height="16.5" rx="1.5" />
      <path d="M14 9h6v11.5h-6M7 8h4M7 11.5h4M7 15h4" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 21 19.5H3z" />
      <path d="M12 9.5v4.5" />
      <circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h9M17 7h3M4 17h4M12 17h8" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </>
  ),
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13" />,
  edit: <path d="M4 20h4l11-11-4-4L4 16zM13.5 5.5 18.5 10.5" />,
  layers: (
    <>
      <path d="M12 3.5 21 8l-9 4.5L3 8z" />
      <path d="M3 12.5 12 17l9-4.5M3 16.5 12 21l9-4.5" />
    </>
  ),
  logout: <path d="M12 4.5H5.5v15H12M9.5 12H20m0 0-3-3m3 3-3 3" />,
  dot: <circle cx="12" cy="12" r="3.5" fill="currentColor" stroke="none" />,
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  className,
  strokeWidth = 1.7,
}: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx("h-5 w-5 shrink-0", className)}
    >
      {paths[name]}
    </svg>
  );
}
