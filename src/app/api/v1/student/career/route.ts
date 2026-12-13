import { handleApiError, jsonOk } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { buildCapabilityProfile } from "@/lib/career/capability";
import { getActiveRoadmap } from "@/lib/career/roadmap";
import { getRecommendations } from "@/lib/career/recommendations";
import { getCareerProfile } from "@/lib/career/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One call for the career dashboard: capability, target, groups and roadmap. */
export async function GET() {
  try {
    const session = await requireStudentSession();
    const profile = await buildCapabilityProfile(session.userId, session.collegeId);
    const [roadmap, recommendations, careerProfile] = await Promise.all([
      getActiveRoadmap(profile),
      getRecommendations(session.userId, session.collegeId),
      getCareerProfile(session.userId),
    ]);

    return jsonOk({
      capability: {
        domain: profile.domain,
        domainGroup: profile.domainGroup,
        skills: profile.skills,
        assessment: profile.assessment,
        resume: profile.resume,
        projects: profile.projects.length,
        certificates: profile.certificates.length,
        courses: profile.courses,
      },
      careerProfile,
      recommendations: {
        counts: recommendations.counts,
        target: recommendations.target
          ? {
              slug: recommendations.target.slug,
              name: recommendations.target.name,
              readiness: recommendations.target.readiness,
              missingSkills: recommendations.target.missingSkills,
            }
          : null,
        best: recommendations.best.map((row) => ({ id: row.job.id, title: row.job.title, match: row.job.match.score })),
        almost: recommendations.almost.map((row) => ({ id: row.job.id, title: row.job.title, match: row.job.match.score })),
        prepare: recommendations.prepare.map((row) => ({ id: row.job.id, title: row.job.title, match: row.job.match.score })),
        growth: recommendations.growth.map((row) => ({ slug: row.role.slug, name: row.role.name, readiness: row.role.readiness })),
        alternative: recommendations.alternative.map((row) => ({ slug: row.role.slug, name: row.role.name, readiness: row.role.readiness })),
      },
      roadmap: roadmap
        ? {
            role: roadmap.role,
            version: roadmap.version,
            progress: roadmap.progress,
            readiness: roadmap.readiness.score,
            nextMilestone:
              roadmap.milestones.find((row) => row.status !== "COMPLETED") ?? null,
          }
        : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
