import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { recordAudit } from "@/lib/auth/audit";
import { searchJobs, type JobFilters } from "@/lib/student/job-search";

export type JobAlertRow = {
  id: string;
  name: string;
  keywords: string | null;
  location: string | null;
  domain: string | null;
  workMode: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  frequency: string;
  enabled: boolean;
  lastNotifiedAt: string | null;
  matches: number;
};

export type AlertInput = {
  name: string;
  keywords?: string;
  location?: string;
  domain?: string;
  workMode?: string;
  employmentType?: string;
  experienceLevel?: string;
  frequency?: "DAILY" | "WEEKLY";
  enabled?: boolean;
};

function filtersFor(alert: {
  keywords: string | null;
  location: string | null;
  domain: string | null;
  workMode: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
}): JobFilters {
  return {
    q: alert.keywords ?? undefined,
    location: alert.location ?? undefined,
    domain: alert.domain ?? undefined,
    workMode: alert.workMode ?? undefined,
    employmentType: alert.employmentType ?? undefined,
    experienceLevel: alert.experienceLevel ?? undefined,
    sort: "recent",
  };
}

export async function listJobAlerts(userId: string, collegeId: string): Promise<JobAlertRow[]> {
  const alerts = await prisma.jobAlert.findMany({
    where: { studentId: userId },
    orderBy: { createdAt: "desc" },
  });

  return Promise.all(
    alerts.map(async (alert) => {
      const result = await searchJobs(userId, collegeId, filtersFor(alert));
      const matches = result.rows.filter((row) =>
        alert.lastNotifiedAt ? new Date(row.postedOn) > alert.lastNotifiedAt : true,
      ).length;
      return {
        id: alert.id,
        name: alert.name,
        keywords: alert.keywords,
        location: alert.location,
        domain: alert.domain,
        workMode: alert.workMode,
        employmentType: alert.employmentType,
        experienceLevel: alert.experienceLevel,
        frequency: alert.frequency,
        enabled: alert.enabled,
        lastNotifiedAt: alert.lastNotifiedAt?.toISOString() ?? null,
        matches: alert.enabled ? (result.total > 0 ? Math.max(matches, 1) : 0) : 0,
      };
    }),
  );
}

export async function createJobAlert(
  userId: string,
  input: AlertInput,
): Promise<{ id: string }> {
  const existing = await prisma.jobAlert.count({ where: { studentId: userId } });
  if (existing >= 10) {
    throw new ApiError(409, "ALERT_LIMIT", "You can keep up to 10 job alerts.");
  }

  const alert = await prisma.jobAlert.create({
    data: {
      studentId: userId,
      name: input.name,
      keywords: input.keywords ?? null,
      location: input.location ?? null,
      domain: input.domain ?? null,
      workMode: input.workMode ?? null,
      employmentType: input.employmentType ?? null,
      experienceLevel: input.experienceLevel ?? null,
      frequency: input.frequency ?? "WEEKLY",
      enabled: input.enabled ?? true,
    },
    select: { id: true },
  });

  await recordAudit({
    action: "student.job_alert.created",
    outcome: "SUCCESS",
    actorId: userId,
    target: alert.id,
    detail: input.name,
  });

  return alert;
}

export async function updateJobAlert(
  userId: string,
  alertId: string,
  input: Partial<AlertInput>,
): Promise<{ updated: true }> {
  const alert = await prisma.jobAlert.findFirst({
    where: { id: alertId, studentId: userId },
    select: { id: true },
  });
  if (!alert) throw new ApiError(404, "ALERT_NOT_FOUND", "That alert could not be found.");

  await prisma.jobAlert.update({
    where: { id: alert.id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.keywords !== undefined ? { keywords: input.keywords || null } : {}),
      ...(input.location !== undefined ? { location: input.location || null } : {}),
      ...(input.domain !== undefined ? { domain: input.domain || null } : {}),
      ...(input.workMode !== undefined ? { workMode: input.workMode || null } : {}),
      ...(input.employmentType !== undefined ? { employmentType: input.employmentType || null } : {}),
      ...(input.experienceLevel !== undefined ? { experienceLevel: input.experienceLevel || null } : {}),
      ...(input.frequency !== undefined ? { frequency: input.frequency } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    },
  });

  return { updated: true };
}

export async function deleteJobAlert(userId: string, alertId: string): Promise<{ deleted: true }> {
  const alert = await prisma.jobAlert.findFirst({
    where: { id: alertId, studentId: userId },
    select: { id: true },
  });
  if (!alert) throw new ApiError(404, "ALERT_NOT_FOUND", "That alert could not be found.");
  await prisma.jobAlert.delete({ where: { id: alert.id } });
  return { deleted: true };
}

/* -------------------------------------------------------- job preferences */

export type PreferenceRow = {
  domains: string[];
  locations: string[];
  workModes: string[];
  employmentTypes: string[];
  minMatch: number | null;
};

export async function getJobPreferences(userId: string): Promise<PreferenceRow> {
  const row = await prisma.jobPreference.findUnique({ where: { studentId: userId } });
  return {
    domains: row?.domains ?? [],
    locations: row?.locations ?? [],
    workModes: row?.workModes ?? [],
    employmentTypes: row?.employmentTypes ?? [],
    minMatch: row?.minMatch ?? null,
  };
}

export async function saveJobPreferences(
  userId: string,
  input: PreferenceRow,
): Promise<{ saved: true }> {
  await prisma.jobPreference.upsert({
    where: { studentId: userId },
    create: {
      studentId: userId,
      domains: input.domains,
      locations: input.locations,
      workModes: input.workModes,
      employmentTypes: input.employmentTypes,
      minMatch: input.minMatch,
    },
    update: {
      domains: input.domains,
      locations: input.locations,
      workModes: input.workModes,
      employmentTypes: input.employmentTypes,
      minMatch: input.minMatch,
    },
  });

  // Keep the match engine's two preference inputs in step with the form.
  await prisma.student.update({
    where: { userId },
    data: {
      ...(input.locations[0] ? { preferredLocation: input.locations[0] } : {}),
      ...(input.workModes[0] ? { preferredWorkMode: input.workModes[0] } : {}),
    },
  });

  await recordAudit({
    action: "student.job_preferences.saved",
    outcome: "SUCCESS",
    actorId: userId,
  });

  return { saved: true };
}
