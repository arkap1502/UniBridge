import "server-only";

import { prisma } from "@/lib/db";
import { ApiError } from "@/lib/http";
import { recordAudit } from "@/lib/auth/audit";
import type { AdminSettingsInput } from "@/lib/validation/admin";

/**
 * Platform-wide switches. A missing row means the documented default, so a new
 * deployment needs no seed and a deleted row cannot open or close the platform.
 */
export const SETTING_KEYS = {
  collegeRegistrationOpen: "college.registration.open",
  studentRegistrationOpen: "student.registration.open",
} as const;

export type PlatformSettings = {
  collegeRegistrationOpen: boolean;
  studentRegistrationOpen: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
};

const DEFAULTS: PlatformSettings = {
  collegeRegistrationOpen: true,
  studentRegistrationOpen: true,
  updatedAt: null,
  updatedBy: null,
};

function parseBoolean(value: string, fallback: boolean): boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const rows = await prisma.platformSetting.findMany({
    where: { key: { in: Object.values(SETTING_KEYS) } },
  });
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const latest = rows.reduce<Date | null>(
    (newest, row) => (!newest || row.updatedAt > newest ? row.updatedAt : newest),
    null,
  );

  return {
    collegeRegistrationOpen: parseBoolean(
      byKey.get(SETTING_KEYS.collegeRegistrationOpen)?.value ?? "",
      DEFAULTS.collegeRegistrationOpen,
    ),
    studentRegistrationOpen: parseBoolean(
      byKey.get(SETTING_KEYS.studentRegistrationOpen)?.value ?? "",
      DEFAULTS.studentRegistrationOpen,
    ),
    updatedAt: latest ? latest.toISOString() : null,
    updatedBy: rows[0]?.updatedBy ?? null,
  };
}

export async function updatePlatformSettings(
  actorId: string,
  input: AdminSettingsInput,
): Promise<PlatformSettings> {
  const writes: { key: string; value: string }[] = [];
  if (input.collegeRegistrationOpen !== undefined) {
    writes.push({
      key: SETTING_KEYS.collegeRegistrationOpen,
      value: String(input.collegeRegistrationOpen),
    });
  }
  if (input.studentRegistrationOpen !== undefined) {
    writes.push({
      key: SETTING_KEYS.studentRegistrationOpen,
      value: String(input.studentRegistrationOpen),
    });
  }
  if (writes.length === 0) {
    throw new ApiError(422, "VALIDATION_ERROR", "Change at least one setting.");
  }

  await prisma.$transaction(
    writes.map((row) =>
      prisma.platformSetting.upsert({
        where: { key: row.key },
        update: { value: row.value, updatedBy: actorId },
        create: { key: row.key, value: row.value, updatedBy: actorId },
      }),
    ),
  );

  await recordAudit({
    action: "platform.settings.updated",
    outcome: "SUCCESS",
    actorId,
    detail: writes.map((row) => `${row.key}=${row.value}`).join(", "),
  });

  return getPlatformSettings();
}

/** Called by the public registration routes; fails closed to the default. */
export async function assertRegistrationOpen(kind: "COLLEGE" | "STUDENT"): Promise<void> {
  const settings = await getPlatformSettings();
  const open =
    kind === "COLLEGE" ? settings.collegeRegistrationOpen : settings.studentRegistrationOpen;
  if (!open) {
    throw new ApiError(
      403,
      "REGISTRATION_CLOSED",
      kind === "COLLEGE"
        ? "New college registrations are paused. Contact the platform team."
        : "New student registrations are paused. Contact your college office.",
    );
  }
}
