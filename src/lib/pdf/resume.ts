import "server-only";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type PdfResumeData = {
  fullName: string;
  email: string;
  phone: string | null;
  college: string;
  headline: string | null;
  summary: string | null;
  education: {
    institution: string;
    degree: string | null;
    field: string | null;
    startYear: number | null;
    endYear: number | null;
    grade: string | null;
  }[];
  experience: {
    organisation: string;
    role: string | null;
    startDate: string | null;
    endDate: string | null;
    description: string | null;
  }[];
  projects: { title: string; description: string | null; link: string | null }[];
  skills: { skill: string; level: string | null }[];
  certificates: { title: string; issuer: string | null; issuedOn: string | null }[];
};

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = rgb(0.07, 0.13, 0.23);
const MUTED = rgb(0.4, 0.45, 0.55);
const BRAND = rgb(0.05, 0.65, 0.64);

/** Standard fonts only cover WinAnsi, so unsupported characters are dropped. */
export function cleanPdfText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of cleanPdfText(text).split(/\r?\n/)) {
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

/** Builds a clean, one-column A4 resume PDF from stored resume data. */
export async function buildResumePdf(data: PdfResumeData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${cleanPdfText(data.fullName)} - Resume`);
  doc.setAuthor(cleanPdfText(data.fullName));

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
    page.drawText(cleanPdfText(text).toUpperCase(), {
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

  function writeLines(lines: string[], size = 9.5) {
    for (const line of lines) {
      newPageIfNeeded(13);
      page.drawText(line, { x: MARGIN, y, size, font: regular, color: INK });
      y -= size + 2.5;
    }
  }

  function lineWithRight(left: string, right: string, leftFont: PDFFont, size: number) {
    newPageIfNeeded(15);
    page.drawText(cleanPdfText(left), { x: MARGIN, y, size, font: leftFont, color: INK });
    if (right) {
      const value = cleanPdfText(right);
      const width = regular.widthOfTextAtSize(value, 9);
      page.drawText(value, { x: PAGE_WIDTH - MARGIN - width, y, size: 9, font: regular, color: MUTED });
    }
    y -= 14;
  }

  page.drawText(cleanPdfText(data.fullName), { x: MARGIN, y, size: 24, font: bold, color: INK });
  y -= 22;
  if (data.headline) {
    page.drawText(cleanPdfText(data.headline), { x: MARGIN, y, size: 11, font: regular, color: MUTED });
    y -= 16;
  }
  const contact = [data.email, data.phone, data.college].filter(Boolean).join("  |  ");
  page.drawText(cleanPdfText(contact), { x: MARGIN, y, size: 9, font: regular, color: MUTED });
  y -= 8;

  if (data.summary) {
    heading("Summary");
    writeLines(wrap(data.summary, regular, 10, CONTENT_WIDTH), 10);
  }

  if (data.experience.length > 0) {
    heading("Experience");
    for (const role of data.experience) {
      lineWithRight(
        [role.role, role.organisation].filter(Boolean).join(" - "),
        [role.startDate, role.endDate].filter(Boolean).join(" - "),
        bold,
        10.5,
      );
      if (role.description) writeLines(wrap(role.description, regular, 9.5, CONTENT_WIDTH));
      y -= 6;
    }
  }

  if (data.projects.length > 0) {
    heading("Projects");
    for (const project of data.projects) {
      lineWithRight(project.title, "", bold, 10.5);
      if (project.description) writeLines(wrap(project.description, regular, 9.5, CONTENT_WIDTH));
      if (project.link) {
        newPageIfNeeded(14);
        page.drawText(cleanPdfText(project.link), {
          x: MARGIN,
          y,
          size: 8.5,
          font: regular,
          color: BRAND,
        });
        y -= 12;
      }
      y -= 5;
    }
  }

  if (data.education.length > 0) {
    heading("Education");
    for (const row of data.education) {
      lineWithRight(
        [row.degree, row.field].filter(Boolean).join(", ") || row.institution,
        [row.startYear, row.endYear].filter(Boolean).join(" - "),
        bold,
        10.5,
      );
      newPageIfNeeded(14);
      page.drawText(cleanPdfText([row.institution, row.grade].filter(Boolean).join("  |  ")), {
        x: MARGIN,
        y,
        size: 9.5,
        font: regular,
        color: MUTED,
      });
      y -= 16;
    }
  }

  if (data.skills.length > 0) {
    heading("Skills");
    const skillLine = data.skills
      .map((skill) => (skill.level ? `${skill.skill} (${skill.level})` : skill.skill))
      .join("  ·  ");
    writeLines(wrap(skillLine, regular, 9.5, CONTENT_WIDTH));
  }

  if (data.certificates.length > 0) {
    heading("Certifications");
    for (const item of data.certificates) {
      newPageIfNeeded(16);
      const line = cleanPdfText([item.title, item.issuer, item.issuedOn].filter(Boolean).join("  |  "));
      page.drawText(`- ${line}`, { x: MARGIN, y, size: 9.5, font: regular, color: INK });
      y -= 13;
    }
  }

  return doc.save();
}

/** Converts stored snapshot JSON back into the PDF data shape, defensively. */
export function pdfDataFromSnapshot(value: unknown): PdfResumeData | null {
  if (!value || typeof value !== "object") return null;
  const snapshot = value as {
    profile?: {
      fullName?: unknown;
      email?: unknown;
      phone?: unknown;
      college?: unknown;
    };
    resume?: {
      headline?: unknown;
      summary?: unknown;
      education?: unknown;
      experience?: unknown;
      projects?: unknown;
      skills?: unknown;
      certificates?: unknown;
    };
  };
  const profile = snapshot.profile;
  const resume = snapshot.resume;
  if (!profile || !resume) return null;

  const list = (input: unknown): Record<string, unknown>[] =>
    Array.isArray(input) ? input.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object") : [];
  const str = (input: unknown): string | null => (typeof input === "string" ? input : null);
  const num = (input: unknown): number | null => (typeof input === "number" && Number.isFinite(input) ? input : null);

  return {
    fullName: typeof profile.fullName === "string" ? profile.fullName : "Student",
    email: typeof profile.email === "string" ? profile.email : "",
    phone: str(profile.phone),
    college: typeof profile.college === "string" ? profile.college : "",
    headline: str(resume.headline),
    summary: str(resume.summary),
    education: list(resume.education).map((row) => ({
      institution: typeof row.institution === "string" ? row.institution : "Institution",
      degree: str(row.degree),
      field: str(row.field),
      startYear: num(row.startYear),
      endYear: num(row.endYear),
      grade: str(row.grade),
    })),
    experience: list(resume.experience).map((row) => ({
      organisation: typeof row.organisation === "string" ? row.organisation : "Organisation",
      role: str(row.role),
      startDate: str(row.startDate),
      endDate: str(row.endDate),
      description: str(row.description),
    })),
    projects: list(resume.projects).map((row) => ({
      title: typeof row.title === "string" ? row.title : "Project",
      description: str(row.description),
      link: str(row.link),
    })),
    skills: list(resume.skills).map((row) => ({
      skill: typeof row.skill === "string" ? row.skill : "",
      level: str(row.level),
    })),
    certificates: list(resume.certificates).map((row) => ({
      title: typeof row.title === "string" ? row.title : "Certificate",
      issuer: str(row.issuer),
      issuedOn: str(row.issuedOn),
    })),
  };
}
