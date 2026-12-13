import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { handleApiError } from "@/lib/http";
import { getResume } from "@/lib/student/resume";
import { getStudentProfile } from "@/lib/student/profile";
import { requireStudentSession } from "@/lib/student/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = rgb(0.07, 0.13, 0.23);
const MUTED = rgb(0.4, 0.45, 0.55);
const BRAND = rgb(0.05, 0.65, 0.64);

/** pdf-lib's standard fonts only cover WinAnsi, so unsupported characters are dropped. */
function clean(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of clean(text).split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > width && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function writeLines(
  page: PDFPage,
  lines: string[],
  font: PDFFont,
  size: number,
  x: number,
  y: number,
  lineHeight: number,
  colour = INK,
): number {
  let cursor = y;
  for (const line of lines) {
    page.drawText(line, { x, y: cursor, size, font, color: colour });
    cursor -= lineHeight;
  }
  return cursor;
}

export async function GET() {
  try {
    const session = await requireStudentSession();
    const [resume, profile] = await Promise.all([
      getResume(session.userId),
      getStudentProfile(session.userId),
    ]);

    const doc = await PDFDocument.create();
    doc.setTitle(`${profile.fullName} - Resume`);
    doc.setAuthor(profile.fullName);

    const regular = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);

    let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let y = PAGE_HEIGHT - MARGIN;

    function newPageIfNeeded(needed: number) {
      if (y - needed < MARGIN) {
        page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN;
      }
    }

    function heading(text: string) {
      newPageIfNeeded(40);
      y -= 10;
      page.drawText(clean(text).toUpperCase(), {
        x: MARGIN,
        y,
        size: 9.5,
        font: bold,
        color: BRAND,
      });
      y -= 6;
      page.drawLine({
        start: { x: MARGIN, y },
        end: { x: PAGE_WIDTH - MARGIN, y },
        thickness: 0.8,
        color: rgb(0.85, 0.88, 0.92),
      });
      y -= 14;
    }

    /* Header */
    page.drawText(clean(profile.fullName), { x: MARGIN, y, size: 24, font: bold, color: INK });
    y -= 22;
    const headline = clean(resume.headline) || clean([profile.course, profile.department].filter(Boolean).join(", "));
    if (headline) {
      page.drawText(headline, { x: MARGIN, y, size: 11, font: regular, color: MUTED });
      y -= 16;
    }
    const contact = [profile.email, profile.phone, profile.college.name].filter(Boolean).join("  |  ");
    page.drawText(clean(contact), { x: MARGIN, y, size: 9, font: regular, color: MUTED });
    y -= 8;

    if (resume.summary) {
      heading("Summary");
      const lines = wrap(resume.summary, regular, 10, CONTENT_WIDTH);
      newPageIfNeeded(lines.length * 13);
      y = writeLines(page, lines, regular, 10, MARGIN, y, 13);
    }

    if (resume.experience.length > 0) {
      heading("Experience");
      for (const role of resume.experience) {
        newPageIfNeeded(34);
        const title = clean([role.role, role.organisation].filter(Boolean).join(" - "));
        page.drawText(title, { x: MARGIN, y, size: 10.5, font: bold, color: INK });
        const period = clean([role.startDate, role.endDate].filter(Boolean).join(" - "));
        if (period) {
          const width = regular.widthOfTextAtSize(period, 9);
          page.drawText(period, {
            x: PAGE_WIDTH - MARGIN - width,
            y,
            size: 9,
            font: regular,
            color: MUTED,
          });
        }
        y -= 14;
        if (role.description) {
          const lines = wrap(role.description, regular, 9.5, CONTENT_WIDTH);
          newPageIfNeeded(lines.length * 12);
          y = writeLines(page, lines, regular, 9.5, MARGIN, y, 12);
        }
        y -= 6;
      }
    }

    if (resume.projects.length > 0) {
      heading("Projects");
      for (const project of resume.projects) {
        newPageIfNeeded(30);
        page.drawText(clean(project.title), { x: MARGIN, y, size: 10.5, font: bold, color: INK });
        y -= 13;
        if (project.description) {
          const lines = wrap(project.description, regular, 9.5, CONTENT_WIDTH);
          newPageIfNeeded(lines.length * 12);
          y = writeLines(page, lines, regular, 9.5, MARGIN, y, 12);
        }
        if (project.link) {
          page.drawText(clean(project.link), { x: MARGIN, y, size: 8.5, font: regular, color: BRAND });
          y -= 12;
        }
        y -= 5;
      }
    }

    if (resume.education.length > 0) {
      heading("Education");
      for (const row of resume.education) {
        newPageIfNeeded(30);
        const title = clean([row.degree, row.field].filter(Boolean).join(", ") || row.institution);
        page.drawText(title, { x: MARGIN, y, size: 10.5, font: bold, color: INK });
        const period = clean([row.startYear, row.endYear].filter(Boolean).join(" - "));
        if (period) {
          const width = regular.widthOfTextAtSize(period, 9);
          page.drawText(period, { x: PAGE_WIDTH - MARGIN - width, y, size: 9, font: regular, color: MUTED });
        }
        y -= 13;
        const detail = clean([row.institution, row.grade].filter(Boolean).join("  |  "));
        page.drawText(detail, { x: MARGIN, y, size: 9.5, font: regular, color: MUTED });
        y -= 16;
      }
    }

    if (resume.skills.length > 0) {
      heading("Skills");
      const skillLine = resume.skills
        .map((skill) => (skill.level ? `${skill.skill} (${skill.level})` : skill.skill))
        .join("  ·  ");
      const lines = wrap(skillLine, regular, 9.5, CONTENT_WIDTH);
      newPageIfNeeded(lines.length * 12);
      y = writeLines(page, lines, regular, 9.5, MARGIN, y, 12);
    }

    if (resume.certificates.length > 0) {
      heading("Certifications");
      for (const item of resume.certificates) {
        newPageIfNeeded(16);
        const line = clean([item.title, item.issuer, item.issuedOn].filter(Boolean).join("  |  "));
        page.drawText(`- ${line}`, { x: MARGIN, y, size: 9.5, font: regular, color: INK });
        y -= 13;
      }
    }

    const bytes = await doc.save();
    const safeName = profile.fullName.replace(/[^a-zA-Z0-9 _-]/g, "").trim() || "resume";

    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${safeName.replace(/\s+/g, "-")}-resume.pdf"`,
        "cache-control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
