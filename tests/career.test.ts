import { describe, expect, it } from "vitest";

import {
  ROLES,
  RESOURCES,
  SOURCES,
  normaliseSkill,
  resolveDomainGroup,
  skillsMatch,
  textMentionsSkill,
} from "@/lib/career/catalogue";
import { STRENGTH_WEIGHT } from "@/lib/career/evidence";
import { READINESS_WEIGHTS, calculateReadiness } from "@/lib/career/readiness";

const base = {
  requiredSkills: ["Python", "SQL", "Git"],
  matchedSkills: [] as { skill: string; strength: "DEMONSTRATED" | "SUPPORTED" | "DECLARED" | "WEAK" }[],
  projectCount: 0,
  relevantProjectCount: 0,
  assessmentAverage: null as number | null,
  resumeCompleteness: 0,
  certificateCount: 0,
  roadmapCompleted: 0,
  roadmapTotal: 0,
};

describe("career readiness", () => {
  it("weights add up to 100", () => {
    expect(Object.values(READINESS_WEIGHTS).reduce((sum, value) => sum + value, 0)).toBe(100);
  });

  it("scores an empty profile at zero", () => {
    expect(calculateReadiness(base).score).toBe(0);
  });

  it("scores a fully evidenced profile at 100", () => {
    const result = calculateReadiness({
      requiredSkills: ["Python", "SQL", "Git"],
      matchedSkills: [
        { skill: "Python", strength: "DEMONSTRATED" },
        { skill: "SQL", strength: "DEMONSTRATED" },
        { skill: "Git", strength: "DEMONSTRATED" },
      ],
      projectCount: 3,
      relevantProjectCount: 1,
      assessmentAverage: 100,
      resumeCompleteness: 100,
      certificateCount: 3,
      roadmapCompleted: 4,
      roadmapTotal: 4,
    });
    expect(result.score).toBe(100);
  });

  it("halves the technical component when one of two skills is missing", () => {
    const result = calculateReadiness({
      ...base,
      requiredSkills: ["Python", "SQL"],
      matchedSkills: [{ skill: "Python", strength: "DEMONSTRATED" }],
    });
    const technical = result.components.find((row) => row.key === "technical");
    expect(technical?.value).toBe(50);
    expect(technical?.points).toBe(15);
  });

  it("weights declared-only evidence below demonstrated evidence", () => {
    const declared = calculateReadiness({
      ...base,
      requiredSkills: ["Python"],
      matchedSkills: [{ skill: "Python", strength: "DECLARED" }],
    });
    const demonstrated = calculateReadiness({
      ...base,
      requiredSkills: ["Python"],
      matchedSkills: [{ skill: "Python", strength: "DEMONSTRATED" }],
    });
    expect(declared.score).toBeLessThan(demonstrated.score);
  });

  it("names the largest weighted shortfall as the priority", () => {
    const result = calculateReadiness({
      ...base,
      requiredSkills: ["Python"],
      matchedSkills: [{ skill: "Python", strength: "DEMONSTRATED" }],
      assessmentAverage: 90,
    });
    expect(result.priority?.label).toBeTruthy();
    expect(result.missingSkills).toEqual([]);
  });

  it("lists missing skills without inventing them", () => {
    const result = calculateReadiness({
      ...base,
      requiredSkills: ["Python", "SIEM"],
      matchedSkills: [{ skill: "Python", strength: "SUPPORTED" }],
    });
    expect(result.missingSkills).toEqual(["SIEM"]);
  });
});

describe("evidence strength", () => {
  it("orders demonstrated above declared", () => {
    expect(STRENGTH_WEIGHT.DEMONSTRATED).toBeGreaterThan(STRENGTH_WEIGHT.SUPPORTED);
    expect(STRENGTH_WEIGHT.SUPPORTED).toBeGreaterThan(STRENGTH_WEIGHT.DECLARED);
    expect(STRENGTH_WEIGHT.DECLARED).toBeGreaterThan(STRENGTH_WEIGHT.WEAK);
  });
});

describe("catalogue integrity", () => {
  it("has no duplicate role slugs", () => {
    const slugs = ROLES.map((role) => role.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("points every role at a stored source", () => {
    const keys = new Set(SOURCES.map((source) => source.key));
    for (const role of ROLES) {
      expect(keys.has(role.source)).toBe(true);
    }
  });

  it("states insufficient data instead of inventing an outlook", () => {
    for (const role of ROLES.filter((row) => row.futureOutlook === "UNKNOWN")) {
      expect(role.outlookNote.toLowerCase()).toContain("insufficient current data");
      expect(role.outlookHorizon).toBeNull();
    }
  });

  it("gives every role required skills and a summary", () => {
    for (const role of ROLES) {
      expect(role.requiredSkills.length).toBeGreaterThan(0);
      expect(role.summary.length).toBeGreaterThan(20);
      expect(role.outlookNote.length).toBeGreaterThan(20);
    }
  });

  it("stores only https resource links", () => {
    for (const resource of RESOURCES) {
      expect(resource.url.startsWith("https://")).toBe(true);
    }
  });
});

describe("skill matching", () => {
  it("normalises aliases", () => {
    expect(normaliseSkill("JS")).toBe("javascript");
    expect(normaliseSkill("Node.js")).toBe("node.js");
    expect(normaliseSkill("Postgres")).toBe("postgresql");
  });

  it("matches related but not unrelated skills", () => {
    expect(skillsMatch("SQL", "SQL Server")).toBe(true);
    expect(skillsMatch("nodejs", "Node.js")).toBe(true);
    expect(skillsMatch("Java", "JavaScript")).toBe(false);
  });

  it("finds multi-word skills in project text", () => {
    expect(textMentionsSkill("incident response", "Built an incident response tabletop")).toBe(true);
    expect(textMentionsSkill("SIEM", "Analysed logs in Splunk")).toBe(false);
  });

  it("maps free-text domains to a catalogue family", () => {
    expect(resolveDomainGroup("B.Tech Computer Science")).toBe("Information Technology");
    expect(resolveDomainGroup("Cyber Security")).toBe("Cybersecurity");
    expect(resolveDomainGroup("Medical")).toBe("Medical and Healthcare");
    expect(resolveDomainGroup(null)).toBe("Information Technology");
  });
});
