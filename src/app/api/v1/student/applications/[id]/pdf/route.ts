import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/http";
import { requireStudentSession } from "@/lib/student/access";
import { buildResumePdf, pdfDataFromSnapshot } from "@/lib/pdf/resume";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The stored snapshot PDF. Rebuilt from frozen JSON only if the blob is missing. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireStudentSession();
    const { id } = await params;

    const application = await prisma.application.findUnique({
      where: { id },
      select: { id: true, studentId: true, resumePdf: true, resumeSnapshot: true },
    });
    if (!application || application.studentId !== session.userId) {
      throw new ApiError(404, "APPLICATION_NOT_FOUND", "That application could not be found.");
    }

    const bytes = application.resumePdf
      ? new Uint8Array(application.resumePdf)
      : await (async () => {
          const data = pdfDataFromSnapshot(application.resumeSnapshot);
          if (!data) {
            throw new ApiError(404, "PDF_MISSING", "No resume PDF was stored for this application.");
          }
          return buildResumePdf(data);
        })();

    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="application-${application.id}.pdf"`,
        "cache-control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
