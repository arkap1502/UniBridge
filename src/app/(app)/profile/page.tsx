import type { Metadata } from "next";

import { PageHeader } from "@/components/app/app-shell";
import { ProfileForm } from "@/components/app/student-actions";
import { Badge, Panel, PanelHeader } from "@/components/app/ui";
import { getStudentProfile } from "@/lib/student/profile";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const viewer = await requireStudent();
  const userId = viewer.context.user.id;

  const profile =
    userId !== "preview" ? await getStudentProfile(userId).catch(() => null) : null;

  const initial = profile
    ? {
        fullName: profile.fullName,
        rollNumber: profile.rollNumber,
        email: profile.email,
        department: profile.department ?? "",
        course: profile.course ?? "",
        graduationYear: profile.graduationYear ? String(profile.graduationYear) : "",
        phone: profile.phone ?? "",
        domain: profile.domain ?? "",
        preferredLocation: profile.preferredLocation ?? "",
        preferredWorkMode: profile.preferredWorkMode ?? "",
        collegeName: profile.college.name,
        collegeCode: profile.college.code,
      }
    : {
        fullName: viewer.context.student?.fullName ?? viewer.name,
        rollNumber: viewer.context.student?.rollNumber ?? "",
        email: viewer.context.user.email,
        department: viewer.context.student?.department ?? "",
        course: viewer.context.student?.course ?? "",
        graduationYear: viewer.context.student?.graduationYear
          ? String(viewer.context.student.graduationYear)
          : "",
        phone: "",
        domain: viewer.context.student?.domain ?? "",
        preferredLocation: "",
        preferredWorkMode: "",
        collegeName: viewer.context.college?.name ?? "",
        collegeCode: viewer.context.college?.code ?? null,
      };

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="My profile"
        description="Your identifiers come from your college. You can change the rest."
        initials={viewer.initials}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <PanelHeader
            title="Profile details"
            description="Updates are saved to your student record"
            icon="idCard"
          />
          <div className="mt-4">
            <ProfileForm initial={initial} />
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Verification" icon="shield" />
            <ul className="mt-3 space-y-2">
              <li className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] text-slate-ink">Email</span>
                <Badge tone={profile?.verifiedEmail ? "green" : "amber"}>
                  {profile?.verifiedEmail ? "Verified" : "Pending"}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] text-slate-ink">College enrolment</span>
                <Badge tone={profile?.collegeApproved ? "green" : "amber"}>
                  {profile?.collegeApproved ? "Approved" : "Pending"}
                </Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] text-slate-ink">College</span>
                <span className="text-right text-[11.5px] font-semibold text-ink">
                  {profile?.college.name ?? initial.collegeName}
                </span>
              </li>
            </ul>
          </Panel>

          <Panel>
            <PanelHeader title="Why this matters" icon="briefcase" />
            <p className="mt-2 text-[11.5px] leading-relaxed text-slate-ink">
              Your domain, skills, preferred location and work mode feed the job match score. Keep
              them current.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
