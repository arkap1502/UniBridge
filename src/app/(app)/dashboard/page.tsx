import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Brand } from "@/components/brand";
import { SignOutButton } from "./sign-out-button";
import { getAuthContext, type AuthContext } from "@/lib/auth/session";
import { cx } from "@/lib/cx";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const roleLabels: Record<string, string> = {
  STUDENT: "Student",
  COLLEGE_ADMIN: "College admin",
  FACULTY: "Faculty",
  PLACEMENT: "Placement officer",
  LIBRARIAN: "Librarian",
  PLATFORM_ADMIN: "Platform team",
};

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line/70 py-2.5 last:border-0">
      <dt className="text-[12.5px] text-slate-ink">{label}</dt>
      <dd className="text-right text-[13.5px] font-semibold text-ink">{value}</dd>
    </div>
  );
}

/**
 * Stand-in account used only while DEV_AUTH_BYPASS is on, so the app screens can
 * be built without signing in. It is display data, never a real session.
 */
const previewContext: AuthContext = {
  sessionId: "preview",
  user: {
    id: "preview",
    email: "riya.sharma@example.edu",
    role: "STUDENT",
    status: "ACTIVE",
    emailVerifiedAt: new Date(0),
  },
  staff: null,
  student: {
    rollNumber: "2024CS0147",
    fullName: "Riya Sharma",
    department: "Computer Science",
    course: "B.Tech",
    graduationYear: 2028,
    collegeApproved: true,
  },
  college: {
    id: "preview",
    name: "Calcutta Institute of Technology",
    code: "COL-7K2M9X",
    status: "ACTIVE",
    city: "Kolkata",
  },
  restrictedReason: null,
};

export default async function DashboardPage() {
  const session = await getAuthContext();
  if (!session && !env.devAuthBypass) redirect("/login");

  const preview = !session;
  const context = session ?? previewContext;

  const name = context.staff?.fullName ?? context.student?.fullName ?? "there";
  const firstName = name.split(/\s+/)[0] ?? name;
  const memberLabel = context.user.role === "STUDENT" ? "Student ID" : "Staff ID";
  const memberValue = context.staff?.staffId ?? context.student?.rollNumber ?? "—";
  const restricted = context.restrictedReason;

  return (
    <div className="min-h-dvh bg-mist">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Brand />
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[13px] leading-tight font-semibold text-ink">{name}</p>
              <p className="text-[11.5px] text-slate-ink">
                {context.college?.name ?? roleLabels[context.user.role]}
              </p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-tint text-[12px] font-bold text-teal-deep">
              {initialsOf(name) || "UB"}
            </span>
            {preview ? (
              <a
                href="/login"
                className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-ink transition hover:border-[#cbd5e1] hover:bg-mist"
              >
                Sign in
              </a>
            ) : (
              <SignOutButton />
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        {preview ? (
          <div className="mb-6 rounded-xl border border-amber/50 bg-amber-tint/70 px-4 py-3 text-[12.5px] leading-relaxed text-[#92400e]">
            <strong className="font-semibold">Design preview.</strong> Sign-in and registration
            are detached on this machine, so this page renders a sample student. Everything
            below is placeholder data. Remove <code>DEV_AUTH_BYPASS</code> from <code>.env</code>{" "}
            to put the login guard back.
          </div>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-teal-deep uppercase">
              {roleLabels[context.user.role] ?? context.user.role}
            </p>
            <h1 className="mt-1 text-[30px] leading-tight font-semibold tracking-tight text-ink sm:text-[34px]">
              {greeting()}, {firstName}
            </h1>
            <p className="mt-1.5 text-[14px] text-slate-ink">
              {context.college
                ? `${context.college.name}${context.college.code ? ` · ${context.college.code}` : ""}`
                : "UniBridge account"}
            </p>
          </div>
          <span
            className={cx(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold",
              restricted ? "bg-amber-tint text-[#b45309]" : "bg-[#dcfce7] text-[#166534]",
            )}
          >
            <span
              className={cx("h-1.5 w-1.5 rounded-full", restricted ? "bg-amber" : "bg-positive")}
            />
            {restricted ? "Approval pending" : "Account active"}
          </span>
        </div>

        {restricted ? (
          <section className="mt-7 rounded-2xl border border-amber/40 bg-amber-tint/60 p-5 sm:p-6">
            <h2 className="text-[16px] font-semibold text-[#92400e]">
              {restricted === "STUDENT_APPROVAL"
                ? "Your college is confirming your Student ID"
                : "Your college is waiting for platform approval"}
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-[#92400e]/85">
              {restricted === "STUDENT_APPROVAL"
                ? "You can sign in, but practice, library and job features unlock once your college approves you. Ask your college office if this takes more than a few days."
                : "Sign-in works, but college features unlock after the UniBridge team verifies your affiliation and issues your College ID."}
            </p>
          </section>
        ) : null}

        <div className="mt-7 grid gap-5 lg:grid-cols-[1.35fr_1fr]">
          <section className="card-surface p-5 sm:p-6">
            <h2 className="text-[15px] font-semibold text-ink">Account details</h2>
            <p className="mt-0.5 text-[12.5px] text-slate-ink">
              Everything here identifies you — never share your password.
            </p>
            <dl className="mt-3">
              <DetailRow label="Name" value={name} />
              <DetailRow label="Role" value={roleLabels[context.user.role] ?? context.user.role} />
              <DetailRow label="College" value={context.college?.name ?? "Not linked yet"} />
              <DetailRow label="College ID" value={context.college?.code ?? "Issued on approval"} />
              <DetailRow label={memberLabel} value={memberValue} />
              {context.student ? (
                <DetailRow
                  label="Course"
                  value={[context.student.course, context.student.department]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                />
              ) : null}
              {context.staff?.designation ? (
                <DetailRow label="Designation" value={context.staff.designation} />
              ) : null}
              <DetailRow label="Email" value={context.user.email} />
              <DetailRow
                label="Email status"
                value={context.user.emailVerifiedAt ? "Verified" : "Not verified"}
              />
            </dl>
          </section>

          <div className="space-y-5">
            <section className="card-surface p-5 sm:p-6">
              <h2 className="text-[15px] font-semibold text-ink">This session</h2>
              <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-slate-ink">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-teal" />
                  Signs out automatically after 30 minutes idle or 12 hours total.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-teal" />
                  Session token stored server-side; the browser holds an HttpOnly cookie.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-teal" />
                  Password hashed with Argon2id; five wrong attempts lock the account briefly.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-teal" />
                  Every action is CSRF-checked and written to the audit log.
                </li>
              </ul>
            </section>

            <section className="rounded-2xl border border-line bg-ink p-5 text-white sm:p-6">
              <h2 className="text-[15px] font-semibold">What comes next</h2>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/65">
                Resume builder, daily practice, library search and matched jobs arrive in the next
                build. Your account, college link and secure sign-in are ready.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
