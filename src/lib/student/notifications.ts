import "server-only";

import { prisma } from "@/lib/db";

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

export async function listNotifications(
  userId: string,
  limit = 20,
): Promise<{ unread: number; rows: NotificationRow[] }> {
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 50),
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);

  return {
    unread,
    rows: rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      link: row.link,
      read: row.readAt !== null,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

/** Marks specific notifications (or every unread one) as read, owner-scoped. */
export async function markNotificationsRead(
  userId: string,
  ids?: string[],
): Promise<{ updated: number; unread: number }> {
  const result = await prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
      ...(ids && ids.length > 0 ? { id: { in: ids } } : {}),
    },
    data: { readAt: new Date() },
  });

  const unread = await prisma.notification.count({ where: { userId, readAt: null } });
  return { updated: result.count, unread };
}
