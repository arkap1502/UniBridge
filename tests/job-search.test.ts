import { describe, expect, it } from "vitest";

import { MATCH_WEIGHTS, scoreOpportunity, type MatchContext } from "@/lib/student/match";
import { parseJobQuery } from "@/lib/student/smart-search";

const context: MatchContext = {
  domain: "Information Technology",
  graduationYear: 2026,
  preferredLocation: "Kolkata",
  preferredWorkMode: "HYBRID",
  skills: ["Python", "SQL", "Excel"],
  averageScore: 100,
  streakDays: 12,
  courseCompletion: 100,
};

const job = {
  domain: "Information Technology",
  requiredSkills: ["Python", "SQL"],
  minScore: null,
  graduationYear: 2026,
  location: "Kolkata",
  workMode: "HYBRID",
  applyBy: null,
};

describe("match formula", () => {
  it("adds up to the documented weights", () => {
    expect(Object.values(MATCH_WEIGHTS).reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it("gives a perfect profile 100 and eligibility", () => {
    const result = scoreOpportunity(job, context);
    expect(result.score).toBe(100);
    expect(result.eligible).toBe(true);
    expect(result.matchedSkills).toEqual(["Python", "SQL"]);
    expect(result.missingSkills).toEqual([]);
  });

  it("lowers the score and lists missing skills", () => {
    const result = scoreOpportunity({ ...job, requiredSkills: ["Python", "Linux"] }, context);
    expect(result.missingSkills).toEqual(["Linux"]);
    expect(result.reasons.skills).toBe(13);
    expect(result.score).toBeLessThan(100);
  });

  it("is not eligible below the minimum average score", () => {
    const result = scoreOpportunity({ ...job, minScore: 90 }, { ...context, averageScore: 80 });
    expect(result.eligible).toBe(false);
  });

  it("is not eligible when the deadline has passed", () => {
    const result = scoreOpportunity({ ...job, applyBy: new Date("2020-01-01") }, context);
    expect(result.eligible).toBe(false);
  });

  it("ignores personal traits even if the caller passes them", () => {
    const withTraits = scoreOpportunity(
      { ...job, gender: "X", religion: "Y", caste: "Z" } as typeof job,
      context,
    );
    expect(withTraits.score).toBe(scoreOpportunity(job, context).score);
  });
});

describe("smart search parser", () => {
  it("reads a full sentence", () => {
    const { filters, detected } = parseJobQuery(
      "I want a remote Python developer internship in Kolkata for freshers",
    );
    expect(filters.workMode).toBe("REMOTE");
    expect(filters.employmentType).toBe("INTERNSHIP");
    expect(filters.experienceLevel).toBe("INTERNSHIP");
    expect(filters.location).toBe("Kolkata");
    expect(filters.q).toBe("Python");
    expect(detected.length).toBeGreaterThanOrEqual(4);
  });

  it("reads a skills request", () => {
    const { filters } = parseJobQuery("Data analyst jobs requiring SQL and Python");
    expect(filters.q).toBe("SQL");
  });

  it("treats final-year as fresher", () => {
    const { filters } = parseJobQuery("Cybersecurity internships for final-year students");
    expect(filters.experienceLevel).toBe("INTERNSHIP");
    expect(filters.domain).toBe("Cybersecurity");
  });

  it("reads on-site and full-time", () => {
    const { filters } = parseJobQuery("on-site React full-time jobs in Bengaluru");
    expect(filters.workMode).toBe("ONSITE");
    expect(filters.employmentType).toBe("FULL_TIME");
    expect(filters.location).toBe("Bengaluru");
  });

  it("keeps a plain keyword when nothing matches", () => {
    const { filters } = parseJobQuery("backend engineer");
    expect(filters.q).toBe("backend engineer");
  });
});
