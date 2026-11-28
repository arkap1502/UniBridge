import type { Metadata, Viewport } from "next";

import "./globals.css";

// The CSP in middleware uses a per-request nonce, and Next.js only applies that
// nonce to dynamically rendered HTML. A statically prerendered page ships its
// scripts without a nonce, so the browser blocks them and hydration blanks the
// page. Render every route on demand so the nonce is always present.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "UniBridge — Bridge the gap between campus and career",
    template: "%s · UniBridge",
  },
  description:
    "UniBridge connects students and colleges: resumes, daily practice, library and hiring in one place.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#12203A",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
