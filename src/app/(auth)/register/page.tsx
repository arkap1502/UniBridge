import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard, AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Create an account" };

const options = [
  {
    href: "/register/student",
    title: "I am a student",
    body: "Build your resume, practise daily, search the library and apply to matched jobs.",
    points: ["Needs your College ID and Student ID", "Your college confirms your enrolment"],
    accent: "teal",
  },
  {
    href: "/register/college",
    title: "I represent a college",
    body: "Track student progress, publish videos, run the library and manage placements.",
    points: ["Verified before activation", "College ID issued after approval"],
    accent: "amber",
  },
] as const;

export default function RegisterChooserPage() {
  return (
    <AuthShell>
      <AuthCard
        eyebrow="Get started"
        title="Create your UniBridge account"
        subtitle="Choose the side you belong to. Each side has its own registration."
      >
        <div className="space-y-3">
          {options.map((option) => (
            <Link
              key={option.href}
              href={option.href}
              className="group flex items-start gap-3.5 rounded-xl border border-line bg-white px-4 py-4 transition hover:border-teal/50 hover:bg-teal-tint/30 focus-visible:border-teal"
            >
              <span
                className={
                  option.accent === "teal"
                    ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-teal-deep"
                    : "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]"
                }
              >
                {option.accent === "teal" ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none">
                    <path d="M12 12a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M5 19.5c1.2-3.1 3.8-4.7 7-4.7s5.8 1.6 7 4.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none">
                    <path d="M3 9.5L12 4l9 5.5-9 5.5-9-5.5z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                    <path d="M6.5 12v4.2c0 .8 2.4 2.3 5.5 2.3s5.5-1.5 5.5-2.3V12" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold text-ink">{option.title}</span>
                  <svg
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-teal-deep"
                  >
                    <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-slate-ink">{option.body}</span>
                <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {option.points.map((point) => (
                    <span key={point} className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-ink">
                      <span className="h-1 w-1 rounded-full bg-muted" />
                      {point}
                    </span>
                  ))}
                </span>
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-5 text-center text-[13px] text-slate-ink">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-teal-deep hover:underline">
            Sign in
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
