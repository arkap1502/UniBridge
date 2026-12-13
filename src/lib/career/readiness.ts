import { STRENGTH_WEIGHT, type EvidenceStrength } from "@/lib/career/evidence";

/**
 * Career readiness is separate from the job match percentage.
 *
 * It answers "how ready is this student for this target role?" using evidence,
 * not a hiring probability. Weights add up to 100:
 *   technical skills 30, projects 15, assessment 20, resume 15,
 *   certifications 10, interview preparation 10.
 */

export const READINESS_WEIGHTS = {
  technical: 30,
  projects: 15,
  assessment: 20,
  resume: 15,
  certifications: 10,
  interview: 10,
} as const;

export type ReadinessKey = keyof typeof READINESS_WEIGHTS;

export type ReadinessInput = {
  /** Every skill the target role asks for. */
  requiredSkills: string[];
  /** Skills the student can show, with their evidence strength. */
  matchedSkills: { skill: string; strength: EvidenceStrength }[];
  projectCount: number;
  relevantProjectCount: number;
  assessmentAverage: number | null;
  resumeCompleteness: number;
  certificateCount: number;
  roadmapCompleted: number;
  roadmapTotal: number;
};

export type ReadinessComponent = {
  key: ReadinessKey;
  label: string;
  weight: number;
  /** 0-100 for this component. */
  value: number;
  points: number;
  detail: string;
  status: "strong" | "ok" | "weak";
};

export type Readiness = {
  score: number;
  components: ReadinessComponent[];
  strongest: string[];
  missingSkills: string[];
  priority: { label: string; action: string } | null;
  nextActions: string[];
};

const clamp = (value: number, min = 0, max = 100) => Math.min(Math.max(value, min), max);

function statusOf(value: number): "strong" | "ok" | "weak" {
  if (value >= 70) return "strong";
  if (value >= 40) return "ok";
  return "weak";
}

export function calculateReadiness(input: ReadinessInput): Readiness {
  const required = input.requiredSkills.length || 1;
  const weightedSkill = input.matchedSkills.reduce(
    (sum, row) => sum + (STRENGTH_WEIGHT[row.strength] ?? 0),
    0,
  );
  const technicalValue = clamp(Math.round((weightedSkill / required) * 100));

  const projectBase = (Math.min(input.projectCount, 3) / 3) * 80;
  const projectValue = clamp(Math.round(projectBase + (input.relevantProjectCount > 0 ? 20 : 0)));

  const assessmentValue = clamp(Math.round(input.assessmentAverage ?? 0));
  const resumeValue = clamp(Math.round(input.resumeCompleteness));
  const certificationValue = clamp(Math.min(input.certificateCount, 3) * 34);
  const interviewValue =
    input.roadmapTotal > 0
      ? clamp(Math.round((input.roadmapCompleted / input.roadmapTotal) * 100))
      : 0;

  const components: ReadinessComponent[] = [
    {
      key: "technical",
      label: "Technical skills",
      weight: READINESS_WEIGHTS.technical,
      value: technicalValue,
      points: Math.round((technicalValue / 100) * READINESS_WEIGHTS.technical),
      detail: `${input.matchedSkills.length} of ${input.requiredSkills.length} required skills have evidence`,
      status: statusOf(technicalValue),
    },
    {
      key: "projects",
      label: "Practical projects",
      weight: READINESS_WEIGHTS.projects,
      value: projectValue,
      points: Math.round((projectValue / 100) * READINESS_WEIGHTS.projects),
      detail:
        input.projectCount === 0
          ? "No projects on your resume yet"
          : `${input.projectCount} project${input.projectCount === 1 ? "" : "s"}${
              input.relevantProjectCount > 0 ? `, ${input.relevantProjectCount} relevant to this role` : ""
            }`,
      status: statusOf(projectValue),
    },
    {
      key: "assessment",
      label: "Assessment performance",
      weight: READINESS_WEIGHTS.assessment,
      value: assessmentValue,
      points: Math.round((assessmentValue / 100) * READINESS_WEIGHTS.assessment),
      detail:
        input.assessmentAverage === null
          ? "No daily tests submitted in the last 60 days"
          : `Average ${input.assessmentAverage}% in the last 60 days`,
      status: statusOf(assessmentValue),
    },
    {
      key: "resume",
      label: "Resume quality",
      weight: READINESS_WEIGHTS.resume,
      value: resumeValue,
      points: Math.round((resumeValue / 100) * READINESS_WEIGHTS.resume),
      detail: `Resume completeness ${resumeValue}%`,
      status: statusOf(resumeValue),
    },
    {
      key: "certifications",
      label: "Certifications",
      weight: READINESS_WEIGHTS.certifications,
      value: certificationValue,
      points: Math.round((certificationValue / 100) * READINESS_WEIGHTS.certifications),
      detail:
        input.certificateCount === 0
          ? "No certificates on your resume"
          : `${input.certificateCount} certificate${input.certificateCount === 1 ? "" : "s"} listed`,
      status: statusOf(certificationValue),
    },
    {
      key: "interview",
      label: "Interview preparation",
      weight: READINESS_WEIGHTS.interview,
      value: interviewValue,
      points: Math.round((interviewValue / 100) * READINESS_WEIGHTS.interview),
      detail:
        input.roadmapTotal === 0
          ? "No roadmap yet for this role"
          : `${input.roadmapCompleted} of ${input.roadmapTotal} roadmap milestones done`,
      status: statusOf(interviewValue),
    },
  ];

  const score = components.reduce((sum, component) => sum + component.points, 0);
  const missingSkills = input.requiredSkills.filter(
    (skill) => !input.matchedSkills.some((row) => row.skill === skill),
  );

  // The priority is the component with the largest weighted shortfall.
  const gap = components
    .map((component) => ({ component, shortfall: (component.weight * (100 - component.value)) / 100 }))
    .sort((a, b) => b.shortfall - a.shortfall)[0];

  const actions: Record<ReadinessKey, string> = {
    technical: missingSkills[0]
      ? `Build evidence for ${missingSkills[0]} with one small practical task.`
      : "Keep your strongest skills sharp with weekly practice.",
    projects: "Add one role-relevant project to your resume with a short outcome.",
    assessment: "Take the daily test on your weakest topic for five days.",
    resume: "Fill the empty resume sections, then regenerate your PDF.",
    certifications: "Plan one recognised certificate for this role.",
    interview: "Generate a roadmap and finish the first milestone.",
  };

  return {
    score: clamp(score),
    components,
    strongest: components.filter((component) => component.status === "strong").map((component) => component.label),
    missingSkills,
    priority: gap ? { label: gap.component.label, action: actions[gap.component.key] } : null,
    nextActions: components
      .filter((component) => component.status !== "strong")
      .slice(0, 3)
      .map((component) => actions[component.key]),
  };
}
