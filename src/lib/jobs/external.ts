import "server-only";

import { prisma } from "@/lib/db";
import { recordAudit } from "@/lib/auth/audit";
import { env } from "@/lib/env";

/**
 * External job feed adapter.
 *
 * UniBridge only imports roles from a licensed feed or an official company API.
 * Nothing is scraped, and an external role always keeps its original URL so a
 * student applies on the employer's own site.
 *
 * Configure with:
 *   JOB_FEED_PROVIDER  a short name, e.g. "partner-feed"
 *   JOB_FEED_URL       an https endpoint that returns a JSON array of roles
 *   JOB_FEED_API_KEY   the key issued by the provider
 *
 * Without these values the sync reports "not configured" and internal roles
 * keep working untouched.
 */

export type FeedRole = {
  externalId: string;
  title: string;
  company: string;
  description: string;
  applyUrl: string;
  location?: string;
  workMode?: "REMOTE" | "HYBRID" | "ONSITE";
  employmentType?: "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "CONTRACT";
  domain?: string;
  requiredSkills?: string[];
  salaryMin?: number;
  salaryMax?: number;
  postedAt?: string;
};

export type SyncResult = {
  configured: boolean;
  provider: string | null;
  reason?: string;
  imported: number;
  updated: number;
  skipped: number;
  errors: string[];
};

function isHttps(value: string | null | undefined): value is string {
  return Boolean(value && /^https:\/\/[^\s]+$/i.test(value));
}

export function feedStatus(): { configured: boolean; provider: string | null; reason?: string } {
  if (!env.jobFeedProvider || !isHttps(env.jobFeedUrl) || !env.jobFeedApiKey) {
    return {
      configured: false,
      provider: env.jobFeedProvider,
      reason:
        "No licensed job feed is configured. Set JOB_FEED_PROVIDER, JOB_FEED_URL and JOB_FEED_API_KEY to import external roles.",
    };
  }
  return { configured: true, provider: env.jobFeedProvider };
}

/** Validates one feed row. Anything incomplete is dropped, never guessed. */
export function normaliseFeedRole(raw: unknown): FeedRole | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const text = (key: string) => (typeof row[key] === "string" ? (row[key] as string).trim() : "");

  const externalId = text("id") || text("externalId");
  const title = text("title");
  const company = text("company");
  const description = text("description");
  const applyUrl = text("applyUrl") || text("url");

  if (!externalId || !title || !company || description.length < 20 || !isHttps(applyUrl)) return null;

  const skills = Array.isArray(row.requiredSkills)
    ? row.requiredSkills.filter((value): value is string => typeof value === "string").slice(0, 15)
    : [];

  const mode = text("workMode").toUpperCase();
  const employment = text("employmentType").toUpperCase();

  return {
    externalId,
    title: title.slice(0, 120),
    company: company.slice(0, 120),
    description: description.slice(0, 4000),
    applyUrl,
    location: text("location") || undefined,
    workMode: ["REMOTE", "HYBRID", "ONSITE"].includes(mode)
      ? (mode as FeedRole["workMode"])
      : undefined,
    employmentType: ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"].includes(employment)
      ? (employment as FeedRole["employmentType"])
      : undefined,
    domain: text("domain") || undefined,
    requiredSkills: skills,
    salaryMin: typeof row.salaryMin === "number" ? Math.max(0, Math.round(row.salaryMin)) : undefined,
    salaryMax: typeof row.salaryMax === "number" ? Math.max(0, Math.round(row.salaryMax)) : undefined,
    postedAt: text("postedAt") || undefined,
  };
}

async function fetchFeed(): Promise<unknown[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(env.jobFeedUrl as string, {
      headers: { accept: "application/json", authorization: `Bearer ${env.jobFeedApiKey}` },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Feed responded ${response.status}`);
    const body: unknown = await response.json();
    if (Array.isArray(body)) return body;
    if (body && typeof body === "object" && Array.isArray((body as { jobs?: unknown }).jobs)) {
      return (body as { jobs: unknown[] }).jobs;
    }
    throw new Error("Feed payload is not a list of roles");
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Imports roles into the college that the scheduler names. Rows are deduped on
 * (source, externalId), so a repeated sync updates instead of duplicating.
 */
export async function syncExternalJobs(collegeId: string, actorId: string | null): Promise<SyncResult> {
  const status = feedStatus();
  if (!status.configured) {
    const result: SyncResult = {
      configured: false,
      provider: status.provider,
      reason: status.reason,
      imported: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };
    await recordAudit({
      action: "jobs.external_sync_skipped",
      outcome: "SUCCESS",
      actorId,
      detail: status.reason,
    });
    return result;
  }

  const source = env.jobFeedProvider as string;
  const result: SyncResult = {
    configured: true,
    provider: source,
    imported: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  };

  let feed: unknown[];
  try {
    feed = await fetchFeed();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Feed request failed";
    await recordAudit({ action: "jobs.external_sync_failed", outcome: "FAILURE", actorId, detail: message });
    return { ...result, errors: [message] };
  }

  for (const raw of feed.slice(0, 500)) {
    const role = normaliseFeedRole(raw);
    if (!role) {
      result.skipped += 1;
      continue;
    }

    try {
      const company = await prisma.company.upsert({
        where: { name: role.company },
        update: {},
        create: { name: role.company },
        select: { id: true },
      });

      const existing = await prisma.opportunity.findFirst({
        where: { source, externalId: role.externalId },
        select: { id: true, collegeId: true },
      });

      if (existing && existing.collegeId !== collegeId) {
        result.skipped += 1;
        continue;
      }

      const data = {
        collegeId,
        companyId: company.id,
        employerName: role.company,
        title: role.title,
        description: role.description,
        type: role.employmentType === "INTERNSHIP" ? "INTERNSHIP" : "JOB",
        employmentType: role.employmentType ?? null,
        domain: role.domain ?? null,
        requiredSkills: role.requiredSkills ?? [],
        location: role.location ?? null,
        workMode: role.workMode ?? null,
        salaryMin: role.salaryMin ?? null,
        salaryMax: role.salaryMax ?? null,
        infoUrl: null,
        source,
        externalId: role.externalId,
        externalUrl: role.applyUrl,
        sourceVerifiedAt: new Date(),
        isOpen: true,
      };

      if (existing) {
        await prisma.opportunity.update({ where: { id: existing.id }, data });
        result.updated += 1;
      } else {
        await prisma.opportunity.create({ data });
        result.imported += 1;
      }
    } catch (error) {
      result.errors.push(
        `${role.externalId}: ${error instanceof Error ? error.message : "could not be saved"}`,
      );
    }
  }

  await recordAudit({
    action: "jobs.external_sync",
    outcome: result.errors.length > 0 ? "FAILURE" : "SUCCESS",
    actorId,
    detail: `${source}: ${result.imported} new, ${result.updated} updated, ${result.skipped} skipped`,
  });

  return result;
}
