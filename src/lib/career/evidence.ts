/** Pure evidence rules, shared by the server services and the unit tests. */

export type EvidenceStrength = "DEMONSTRATED" | "SUPPORTED" | "DECLARED" | "WEAK";

/** Readiness and gap maths multiply by these, so this order must not change. */
export const STRENGTH_WEIGHT: Record<EvidenceStrength, number> = {
  DEMONSTRATED: 1,
  SUPPORTED: 0.75,
  DECLARED: 0.4,
  WEAK: 0.15,
};

export const EVIDENCE_STRENGTH_LABEL: Record<EvidenceStrength, string> = {
  DEMONSTRATED: "Demonstrated",
  SUPPORTED: "Supported by work",
  DECLARED: "Self-declared only",
  WEAK: "Needs improvement",
};
