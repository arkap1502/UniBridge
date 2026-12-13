import { handleApiError, jsonOk } from "@/lib/http";
import { prisma } from "@/lib/db";
import { requireStudentSession } from "@/lib/student/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Curated learning resources. Links are stored only after a human check. */
export async function GET() {
  try {
    await requireStudentSession();
    const rows = await prisma.learningResource.findMany({
      orderBy: [{ topic: "asc" }, { title: "asc" }],
      take: 200,
    });
    return jsonOk(
      rows.map((row) => ({
        slug: row.slug,
        title: row.title,
        provider: row.provider,
        topic: row.topic,
        level: row.level,
        url: row.url,
        free: row.free,
        description: row.description,
        verifiedAt: row.verifiedAt?.toISOString().slice(0, 10) ?? null,
      })),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
