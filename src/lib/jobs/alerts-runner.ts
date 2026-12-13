import "server-only";

import { prisma } from "@/lib/db";
import { notifyUser } from "@/lib/notify";
import { searchJobs } from "@/lib/student/job-search";

/**
 * Job alert runner. It is written for a scheduler (cron or a platform job) and
 * never runs in a browser. A daily alert is checked once in 24 hours and a
 * weekly alert once in 7 days, so the same role is not notified twice.
 */

export type AlertRunResult = {
  checked: number;
  notified: number;
  failures: number;
  skipped: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export async function runJobAlerts(now = new Date()): Promise<AlertRunResult> {
  const alerts = await prisma.jobAlert.findMany({
    where: { enabled: true },
    select: {
      id: true,
      studentId: true,
      name: true,
      keywords: true,
      location: true,
      domain: true,
      workMode: true,
      employmentType: true,
      experienceLevel: true,
      frequency: true,
      lastNotifiedAt: true,
      student: { select: { collegeId: true, user: { select: { deletedAt: true } } } },
    },
    take: 500,
  });

  const result: AlertRunResult = { checked: 0, notified: 0, failures: 0, skipped: 0 };

  for (const alert of alerts) {
    if (alert.student.user.deletedAt) continue;

    const windowMs = alert.frequency === "DAILY" ? DAY_MS : 7 * DAY_MS;
    if (alert.lastNotifiedAt && now.getTime() - alert.lastNotifiedAt.getTime() < windowMs) {
      result.skipped += 1;
      continue;
    }

    result.checked += 1;
    try {
      const search = await searchJobs(alert.studentId, alert.student.collegeId, {
        q: alert.keywords ?? undefined,
        location: alert.location ?? undefined,
        domain: alert.domain ?? undefined,
        workMode: alert.workMode ?? undefined,
        employmentType: alert.employmentType ?? undefined,
        experienceLevel: alert.experienceLevel ?? undefined,
        sort: "recent",
      });

      const since = alert.lastNotifiedAt?.getTime() ?? 0;
      const fresh = search.rows.filter(
        (row) => row.isOpen && new Date(`${row.postedOn}T00:00:00`).getTime() > since,
      );

      if (fresh.length > 0) {
        await notifyUser({
          userId: alert.studentId,
          kind: "JOB_ALERT",
          title: `${fresh.length} new role${fresh.length === 1 ? "" : "s"} for “${alert.name}”`,
          body: fresh
            .slice(0, 3)
            .map((row) => `${row.title} at ${row.employer}`)
            .join(" · "),
          link: "/jobs/alerts",
        });
        result.notified += 1;
      }

      // Advance the window even with no matches, so the next run waits a full period.
      await prisma.jobAlert.update({
        where: { id: alert.id },
        data: { lastNotifiedAt: now },
      });
    } catch (error) {
      console.error("[alerts] run failed", error);
      result.failures += 1;
    }
  }

  return result;
}
