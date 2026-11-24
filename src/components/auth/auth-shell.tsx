import { Brand } from "@/components/brand";

const highlights = [
  "One trusted identity for every student and college",
  "Practice, resume and library in a single place",
  "Jobs matched to your domain, skills and scores",
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1.02fr_1fr]">
      <aside className="ink-panel relative hidden overflow-hidden px-12 py-11 lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div aria-hidden="true" className="ink-grid absolute inset-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-[130%] opacity-[0.12]"
        >
          <svg viewBox="0 0 400 120" className="h-full w-full" fill="none">
            <path d="M0 96c70-78 160-78 200-78s130 0 200 78" stroke="#ffffff" strokeWidth="2" />
            <path d="M40 96V70M120 96V54M200 96V38M280 96V54M360 96V70" stroke="#ffffff" strokeWidth="2" />
            <path d="M0 100h400" stroke="#ffffff" strokeWidth="2" />
          </svg>
        </div>

        <div className="relative">
          <Brand tone="light" size="lg" />
        </div>

        <div className="relative max-w-[430px] py-10">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-white/70 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-teal" />
            Campus to career
          </p>
          <h1 className="text-[38px] leading-[1.1] font-semibold tracking-tight text-white xl:text-[42px]">
            Bridge the gap between campus and career.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/65">
            Resumes, daily practice, library and hiring in one place — for students and the colleges
            that guide them.
          </p>

          <ul className="mt-8 space-y-3.5">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[14px] text-white/80">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal/20 text-teal">
                  <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3 w-3">
                    <path
                      d="M3.2 8.4l3 3L12.8 4.8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/10 pt-5 text-[12px] text-white/45">
          <span>Where students, colleges and companies meet</span>
          <span className="inline-flex items-center gap-1.5">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 text-teal">
              <path
                d="M8 1.8l5 2v4.1c0 3-2.1 5.1-5 6.3-2.9-1.2-5-3.3-5-6.3V3.8l5-2z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
            Secure sign-in
          </span>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 pt-8 pb-6 sm:px-8 lg:px-12">
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[460px]">{children}</div>
        </div>
        <p className="text-center text-[12px] text-slate-ink">
          Protected by Argon2id hashing, rate limits and server-side sessions.
        </p>
      </main>
    </div>
  );
}

export function AuthCard({
  eyebrow,
  title,
  subtitle,
  children,
  wide = false,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <section
      className={
        wide
          ? "card-surface p-6 sm:p-8"
          : "card-surface p-6 sm:p-7"
      }
    >
      {eyebrow ? (
        <p className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-teal-deep uppercase">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">{title}</h2>
      {subtitle ? <p className="mt-1.5 text-[14px] leading-relaxed text-slate-ink">{subtitle}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}
