import Link from "next/link";

import { Brand } from "@/components/brand";

const previewStats = [
  { label: "Learning streak", value: "12 days", tone: "teal" },
  { label: "Average score", value: "82%", tone: "teal" },
  { label: "Jobs matched", value: "5", tone: "amber" },
];

const pillars = [
  {
    title: "One identity per college",
    body: "College ID plus your own Student or Staff ID. Role-based access means each person sees only their own work.",
    accent: false,
  },
  {
    title: "Practice that adds up",
    body: "Daily domain questions, score history and weak topics — the same signals that drive your job matches.",
    accent: false,
  },
  {
    title: "Jobs that fit you",
    body: "Openings from your placement cell ranked by domain, skills, scores and progress, with a plain-English why.",
    accent: true,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Brand />
        <nav className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-xl px-3.5 text-[14px] font-semibold text-ink transition hover:bg-mist"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="inline-flex h-10 items-center rounded-xl bg-teal px-4 text-[14px] font-semibold text-white shadow-[0_12px_26px_-16px_rgba(14,165,164,0.95)] transition hover:bg-teal-deep"
          >
            Create account
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-6 pb-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pt-10 lg:pb-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-mist px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-slate-ink uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" />
              Students · Colleges · Careers
            </p>
            <h1 className="mt-5 text-[40px] leading-[1.06] font-semibold tracking-tight text-ink sm:text-[52px]">
              Bridge the gap between campus and career.
            </h1>
            <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-slate-ink">
              UniBridge gives every student a resume, a daily practice habit and a library — then
              matches them with the jobs and internships that fit their domain, scores and progress.
              Colleges see all of it in one place.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register/student"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-teal px-6 text-[15px] font-semibold text-white shadow-[0_16px_34px_-20px_rgba(14,165,164,0.95)] transition hover:bg-teal-deep"
              >
                Join as a student
              </Link>
              <Link
                href="/register/college"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-line bg-white px-6 text-[15px] font-semibold text-ink transition hover:border-[#cbd5e1] hover:bg-mist"
              >
                Register your college
              </Link>
            </div>

            <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-line pt-5">
              {[
                ["5 signals", "behind every match"],
                ["1 place", "for campus and career"],
                ["Separate", "student and college logins"],
              ].map(([value, label]) => (
                <div key={value}>
                  <dt className="text-[17px] font-semibold tracking-tight text-ink">{value}</dt>
                  <dd className="mt-0.5 text-[11.5px] leading-snug text-slate-ink">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-4 rounded-[28px] bg-teal-tint/70 blur-2xl"
            />
            <div className="ink-panel relative overflow-hidden rounded-2xl p-6 shadow-[0_40px_80px_-50px_rgba(18,32,58,0.9)] sm:p-7">
              <div aria-hidden="true" className="ink-grid absolute inset-0" />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <Brand tone="light" />
                  <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] text-white/55 uppercase">
                    Preview
                  </span>
                </div>

                <p className="mt-7 text-[13px] text-white/55">Good morning, Riya</p>
                <p className="mt-1 text-[20px] font-semibold text-white">
                  Your next best step
                </p>

                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  {previewStats.map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3"
                    >
                      <p
                        className={
                          stat.tone === "amber"
                            ? "text-[19px] font-semibold tracking-tight text-amber"
                            : "text-[19px] font-semibold tracking-tight text-white"
                        }
                      >
                        {stat.value}
                      </p>
                      <p className="mt-0.5 text-[10.5px] leading-tight text-white/50">{stat.label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.06] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[13px] font-semibold text-white">SW Developer Intern</p>
                      <p className="mt-0.5 text-[11px] text-white/50">Acme Tech · Kolkata</p>
                    </div>
                    <span className="rounded-full bg-teal/20 px-2.5 py-1 text-[11px] font-bold text-teal">
                      92% match
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-[92%] rounded-full bg-teal" />
                  </div>
                  <p className="mt-2.5 text-[10.5px] text-white/45">
                    Domain match · Score 80%+ · 6-month internship
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 text-[11px] text-white/45">
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 text-teal">
                    <path
                      d="M8 1.8l5 2v4.1c0 3-2.1 5.1-5 6.3-2.9-1.2-5-3.3-5-6.3V3.8l5-2z"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                  </svg>
                  Argon2id passwords · server-side sessions · rate limits
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-mist/70">
          <div className="mx-auto grid max-w-6xl gap-4 px-5 py-14 sm:px-8 md:grid-cols-3">
            {pillars.map((pillar) => (
              <article
                key={pillar.title}
                className="rounded-2xl border border-line bg-white p-5 shadow-[0_18px_40px_-38px_rgba(18,32,58,0.5)]"
              >
                <span
                  className={
                    pillar.accent
                      ? "inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]"
                      : "inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-tint text-teal-deep"
                  }
                >
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4">
                    <path
                      d="M3 14.5c1.8-4.2 4.3-6.3 7-6.3s5.2 2.1 7 6.3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <path d="M2 15.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
                <h2 className="mt-3.5 text-[15.5px] font-semibold text-ink">{pillar.title}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-ink">{pillar.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-ink px-6 py-8 sm:flex-row sm:items-center sm:px-9">
            <div>
              <h2 className="text-[22px] font-semibold tracking-tight text-white">
                Ready to start?
              </h2>
              <p className="mt-1 text-[13.5px] text-white/60">
                Students join with a College ID. Colleges register for verification.
              </p>
            </div>
            <div className="flex w-full gap-2.5 sm:w-auto">
              <Link
                href="/login"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-white/20 px-5 text-[14px] font-semibold text-white transition hover:bg-white/10 sm:flex-none"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-teal px-5 text-[14px] font-semibold text-white transition hover:bg-teal-deep sm:flex-none"
              >
                Create account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-6 text-[12px] text-slate-ink sm:flex-row sm:px-8">
          <Brand />
          <p>Where students, colleges and companies meet.</p>
        </div>
      </footer>
    </div>
  );
}
