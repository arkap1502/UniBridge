import { prisma } from "@/lib/db";
import { ApiError, handleApiError } from "@/lib/http";
import { PLACEMENT_ROLES, requireCollegeSession } from "@/lib/college/access";
import { buildResumePdf, pdfDataFromSnapshot } from "@/lib/pdf/resume";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Placement staff may open only applications made to their own college's roles. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireCollegeSession("read", PLACEMENT_ROLES);
    const { id } = await params;

    const application = await prisma.application.findUnique({
      where: { id },
      select: {
        id: true,
        resumePdf: true,
        resumeSnapshot: true,
        opportunity: { select: { collegeId: true } },
      },
    });
    if (!application || application.opportunity.collegeId !== session.collegeId) {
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
