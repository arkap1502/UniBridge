import type { JobFilters } from "@/lib/student/job-search";

/**
 * Deterministic natural-language job search. No model call, no network: it
 * only maps words the student typed to filters the database can apply.
 * The page labels this clearly as keyword search.
 */

const WORK_MODES: [RegExp, string][] = [
  [/\bremote\b|\bwork from home\b|\bwfh\b/i, "REMOTE"],
  [/\bhybrid\b/i, "HYBRID"],
  [/\bon[- ]?site\b|\bin[- ]?office\b|\boffice\b/i, "ONSITE"],
];

const EMPLOYMENT: [RegExp, string][] = [
  [/\bintern(ship)?s?\b/i, "INTERNSHIP"],
  [/\bfull[- ]?time\b/i, "FULL_TIME"],
  [/\bpart[- ]?time\b/i, "PART_TIME"],
  [/\bcontract\b/i, "CONTRACT"],
];

const EXPERIENCE: [RegExp, string][] = [
  [/\bintern(ship)?s?\b/i, "INTERNSHIP"],
  [/\bfresher|final[- ]year|graduate|entry[- ]level\b/i, "FRESHER"],
  [/\bassociate\b/i, "ASSOCIATE"],
  [/\bmid[- ]level\b/i, "MID"],
  [/\bsenior\b/i, "SENIOR"],
];

const LOCATIONS = [
  "Kolkata",
  "Bengaluru",
  "Bangalore",
  "Mumbai",
  "Delhi",
  "New Delhi",
  "Chennai",
  "Hyderabad",
  "Pune",
  "Noida",
  "Gurugram",
  "Gurgaon",
  "Ahmedabad",
  "Jaipur",
  "Kochi",
  "Chandigarh",
  "Indore",
  "Coimbatore",
];

const SKILLS = [
  "Python",
  "JavaScript",
  "TypeScript",
  "React",
  "Node.js",
  "SQL",
  "Java",
  "C++",
  "C#",
  "Go",
  "Linux",
  "Git",
  "AWS",
  "Docker",
  "Kubernetes",
  "Excel",
  "Power BI",
  "Tableau",
  "Pandas",
  "NumPy",
  "Machine Learning",
  "Data Analysis",
  "Cybersecurity",
  "Networking",
  "Figma",
  "Communication",
];

const DOMAINS = [
  "Software",
  "Web Development",
  "Data",
  "Cybersecurity",
  "Cloud",
  "AI",
  "Design",
  "Marketing",
  "Finance",
  "HR",
];

export type SmartQuery = {
  filters: Partial<Pick<JobFilters, "q" | "workMode" | "employmentType" | "experienceLevel" | "location" | "domain">>;
  detected: { label: string; value: string }[];
};

export function parseJobQuery(input: string): SmartQuery {
  const text = input.trim().slice(0, 200);
  const detected: SmartQuery["detected"] = [];
  const filters: SmartQuery["filters"] = {};

  for (const [pattern, value] of WORK_MODES) {
    if (pattern.test(text) && !filters.workMode) {
      filters.workMode = value;
      detected.push({ label: "Work mode", value });
    }
  }
  for (const [pattern, value] of EMPLOYMENT) {
    if (pattern.test(text) && !filters.employmentType) {
      filters.employmentType = value;
      detected.push({ label: "Employment", value });
    }
  }
  for (const [pattern, value] of EXPERIENCE) {
    if (pattern.test(text) && !filters.experienceLevel) {
      filters.experienceLevel = value;
      detected.push({ label: "Experience", value });
    }
  }

  const location = LOCATIONS.find((city) => new RegExp(`\\b${city}\\b`, "i").test(text));
  if (location) {
    filters.location = location === "Bangalore" ? "Bengaluru" : location === "Gurgaon" ? "Gurugram" : location;
    detected.push({ label: "Location", value: location });
  }

  const skills = SKILLS.map((skill) => ({
    skill,
    at: text.search(new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")),
  }))
    .filter((row) => row.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((row) => row.skill);
  if (skills.length > 0) {
    filters.q = skills[0];
    detected.push({ label: "Skill", value: skills.join(", ") });
  }

  const domain = DOMAINS.find((value) => new RegExp(`\\b${value}\\b`, "i").test(text));
  if (domain) {
    filters.domain = domain;
    detected.push({ label: "Domain", value: domain });
  }

  if (!filters.q) {
    const cleaned = text
      .replace(/\b(i want|i am looking for|looking for|show me|find me|a|an|the|jobs?|roles?|openings?|for|in|at|with|and|to)\b/gi, " ")
      .replace(/[^\w+#. ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned) filters.q = cleaned.split(" ").slice(0, 4).join(" ");
  }

  return { filters, detected };
}
