import raw from "@/lib/career/catalogue.json";

/**
 * The career catalogue is static, curated data. Each role states the skills a
 * student must show, and each outlook sentence points at a cited source. No
 * demand percentage is stored here: present demand is measured from live
 * UniBridge postings, and the outlook is a qualitative reading of the source.
 */

export type SourceKey = "wef-foj-2025" | "india-skills-2025" | "msde-skill-gap";

export type Outlook = "STRONG" | "MODERATE" | "LIMITED" | "UNKNOWN";

export type CatalogueSource = {
  key: string;
  name: string;
  publisher: string;
  url: string;
  publishedAt: string | null;
  scope: string;
  note: string;
};

export type CatalogueResource = {
  slug: string;
  title: string;
  provider: string;
  topic: string;
  level: string;
  url: string;
  free: boolean | null;
  description: string;
  verifiedAt: string;
};

export type CatalogueRole = {
  slug: string;
  name: string;
  domain: string;
  summary: string;
  entryPath: string;
  requiredSkills: string[];
  softSkills: string[];
  tools: string[];
  certifications: string[];
  projects: string[];
  education: string;
  relatedRoles: string[];
  futureOutlook: Outlook;
  outlookNote: string;
  outlookHorizon: string | null;
  source: SourceKey;
};

export const SOURCES = raw.sources as CatalogueSource[];
export const RESOURCES = raw.resources as CatalogueResource[];
export const ROLES = raw.roles as CatalogueRole[];

export const ROLE_BY_SLUG = new Map(ROLES.map((role) => [role.slug, role]));
export const RESOURCE_BY_SLUG = new Map(RESOURCES.map((resource) => [resource.slug, resource]));
export const SOURCE_BY_KEY = new Map(SOURCES.map((source) => [source.key, source]));

/** Domain families the catalogue covers. Order sets the picker order. */
export const DOMAIN_GROUPS = [
  "Information Technology",
  "Cybersecurity",
  "Data Science and Analytics",
  "Cloud Computing and DevOps",
  "Networking",
  "Business and Management",
  "Finance",
  "Medical and Healthcare",
] as const;

export type DomainGroup = (typeof DOMAIN_GROUPS)[number];

const DOMAIN_ALIASES: [DomainGroup, string[]][] = [
  ["Information Technology", ["information technology", "it", "software", "computer science", "computer", "bca", "mca", "development", "web"]],
  ["Cybersecurity", ["cyber", "security", "information security"]],
  ["Data Science and Analytics", ["data", "analytics", "artificial intelligence", "machine learning", "ai", "ml", "statistics"]],
  ["Cloud Computing and DevOps", ["cloud", "devops", "infrastructure", "aws", "azure"]],
  ["Networking", ["network", "networking", "telecom"]],
  ["Business and Management", ["business", "management", "commerce", "mba", "marketing", "operations"]],
  ["Finance", ["finance", "accounting", "accountancy", "banking", "economics"]],
  ["Medical and Healthcare", ["medical", "health", "healthcare", "nursing", "pharmacy", "biology"]],
];

/** Students type free text. Map it to the nearest catalogue family. */
export function resolveDomainGroup(domain: string | null | undefined): DomainGroup {
  const value = (domain ?? "").trim().toLowerCase();
  if (!value) return "Information Technology";
  const exact = DOMAIN_GROUPS.find((group) => group.toLowerCase() === value);
  if (exact) return exact;
  const tokens = value.split(/[^a-z0-9+#]+/).filter(Boolean);
  // Short aliases such as "it" must match a whole word: "security" ends in "ity".
  const hits = (word: string) =>
    word.length <= 3 ? tokens.includes(word) : value.includes(word);
  for (const [group, words] of DOMAIN_ALIASES) {
    if (words.some(hits)) return group;
  }
  return "Information Technology";
}

export function rolesInDomain(group: DomainGroup): CatalogueRole[] {
  return ROLES.filter((role) => role.domain === group);
}

/* ----------------------------------------------------------- skill matching */

const SKILL_ALIASES: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  postgres: "postgresql",
  node: "node.js",
  nodejs: "node.js",
  "node js": "node.js",
  "next js": "next.js",
  "react js": "react",
  "react.js": "react",
  reactjs: "react",
  py: "python",
  ml: "machine learning",
  ai: "artificial intelligence",
  "rest": "rest apis",
  "rest api": "rest apis",
  "restful apis": "rest apis",
  sql_server: "sql",
  rdbms: "sql",
  "c++": "c++",
  "c#": "c#",
  net: "networking",
  "computer networks": "networking",
  "siem tools": "siem",
  "cyber security": "security",
};

/** Lowercase, trimmed, aliased, single-spaced. */
export function normaliseSkill(value: string): string {
  const key = value
    .toLowerCase()
    .trim()
    .replace(/[._/]+/g, " ")
    .replace(/[^a-z0-9+# ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return SKILL_ALIASES[key] ?? key;
}

export function skillsMatch(a: string, b: string): boolean {
  const left = normaliseSkill(a);
  const right = normaliseSkill(b);
  if (!left || !right) return false;
  if (left === right) return true;
  // "SQL" should match "SQL Server", but "Java" must not match "JavaScript".
  return (
    left.startsWith(`${right} `) ||
    right.startsWith(`${left} `)
  );
}

/** Does a free-text field (project title, certificate, course title) mention a skill? */
export function textMentionsSkill(skill: string, text: string): boolean {
  const target = normaliseSkill(skill);
  if (!target || !text) return false;
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9+#. ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const joined = words.join(" ");
  if (joined.includes(target)) return true;
  // Two-word skills such as "incident response" need every word present.
  const parts = target.split(" ").filter((part) => part.length > 2);
  return parts.length > 1 && parts.every((part) => joined.includes(part));
}

export function findRole(slug: string): CatalogueRole | null {
  return ROLE_BY_SLUG.get(slug) ?? null;
}

export function resourceForTopic(topic: string): CatalogueResource | null {
  return RESOURCES.find((resource) => resource.topic.toLowerCase() === topic.toLowerCase()) ?? null;
}

export const OUTLOOK_LABEL: Record<Outlook, string> = {
  STRONG: "Growing demand cited",
  MODERATE: "Steady demand cited",
  LIMITED: "Limited growth cited",
  UNKNOWN: "Insufficient current data",
};
