import type { Metadata, Viewport } from "next";

import "./globals.css";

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
