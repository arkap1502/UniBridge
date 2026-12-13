import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { ResourceForm } from "@/components/app/library-actions";
import { ActionLink, Badge, EmptyState, Panel, Table } from "@/components/app/ui";
import { listLibraryResources } from "@/lib/college/library-desk";
import { LIBRARY_ROLES } from "@/lib/college/access";
import { searchResources } from "@/lib/student/library";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Digital resources" };
export const dynamic = "force-dynamic";

type Params = Promise<{ q?: string; type?: string; subject?: string; semester?: string }>;

const RESOURCE_TYPES = ["NOTES", "QUESTION_PAPER", "JOURNAL", "SYLLABUS", "OTHER"] as const;

const typeLabels: Record<string, string> = {
  NOTES: "Notes",
  QUESTION_PAPER: "Question paper",
  JOURNAL: "Journal",
  SYLLABUS: "Syllabus",
  OTHER: "Other",
};

const fieldClass =
  "h-9 rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15";

function semesterOf(value?: string): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10 ? parsed : undefined;
}

function Filters({ q, type, subject, semester }: { q?: string; type?: string; subject?: string; semester?: number }) {
  return (
    <form method="get" className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder="Search title or subject"
        aria-label="Search resources"
        className={`${fieldClass} w-[220px]`}
      />
      <select name="type" defaultValue={type ?? ""} aria-label="Type" className={`${fieldClass} w-[170px]`}>
        <option value="">Every type</option>
        {RESOURCE_TYPES.map((value) => (
          <option key={value} value={value}>
            {typeLabels[value]}
          </option>
        ))}
      </select>
      <input
        type="text"
        name="subject"
        defaultValue={subject}
        placeholder="Subject"
        aria-label="Subject"
        className={`${fieldClass} w-[140px]`}
      />
      <input
        type="number"
        name="semester"
        defaultValue={semester}
        min={1}
        max={10}
        placeholder="Semester"
        aria-label="Semester"
        className={`${fieldClass} w-[110px]`}
      />
      <button
        type="submit"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3 text-[12.5px] font-semibold text-white transition hover:bg-ink-soft"
      >
        <Icon name="search" className="h-3.5 w-3.5" /> Filter
      </button>
    </form>
  );
}

export default async function ResourcesPage({ searchParams }: { searchParams: Params }) {
  const viewer = await getViewer();
  const isLibraryStaff = (LIBRARY_ROLES as readonly string[]).includes(viewer.context.user.role);
  if (!viewer.preview && viewer.isStaff && !isLibraryStaff) redirect("/college");
  const params = await searchParams;
  const collegeId = viewer.context.college?.id ?? "";

  const filters = {
    q: params.q?.trim() || undefined,
    type: params.type && (RESOURCE_TYPES as readonly string[]).includes(params.type) ? params.type : undefined,
    subject: params.subject?.trim() || undefined,
    semester: semesterOf(params.semester),
  };

  const rows = viewer.isStaff
    ? await listLibraryResources(collegeId, filters)
    : await searchResources(collegeId, filters);

  return (
    <>
      <PageHeader
        eyebrow={viewer.isStaff ? "Institution" : "Campus"}
        title="Digital resources"
        description={
          viewer.isStaff
            ? "Notes, question papers and journals published to your students."
            : "Notes, previous papers and journals uploaded by your library."
        }
        initials={viewer.initials}
        actions={
          <ActionLink href="/library" icon="library">
            Back to library
          </ActionLink>
        }
      />

      <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Filters {...filters} />
        <span className="text-[11.5px] text-slate-ink">
          {rows.length} resource{rows.length === 1 ? "" : "s"}
        </span>
      </section>

      {viewer.isStaff ? (
        <section className="mt-4">
          <Panel>
            <SectionHeading
              title="Publish a resource"
              description="Files live in private storage; students only see the catalogue entry."
              className="mb-3"
            />
            <ResourceForm />
          </Panel>
        </section>
      ) : null}

      <section className="mt-4">
        {rows.length === 0 ? (
          <EmptyState
            icon="bookOpen"
            title="No resources match"
            description={
              viewer.isStaff
                ? "Publish notes or question papers for this subject and semester."
                : "Ask the library desk to upload material for this subject."
            }
          />
        ) : viewer.isStaff ? (
          <Panel padded={false}>
            <Table
              caption="Library resources"
              head={["Title", "Type", "Subject", "Semester", "File", "Added"]}
              rows={rows.map((row) => [
                <div key={row.id}>
                  <p className="text-[13px] font-semibold text-ink">{row.title}</p>
                  {row.description ? (
                    <p className="line-clamp-1 text-[11.5px] text-slate-ink">{row.description}</p>
                  ) : null}
                </div>,
                <Badge key={`${row.id}-type`} tone="grey">
                  {typeLabels[row.type] ?? row.type}
                </Badge>,
                <span key={`${row.id}-subject`} className="text-[12.5px]">
                  {row.subject ?? "—"}
                </span>,
                <span key={`${row.id}-sem`} className="text-[12.5px]">
                  {row.semester ?? "—"}
                </span>,
                <span key={`${row.id}-file`} className="text-[11.5px] text-slate-ink">
                  {row.mimeType}
                  {row.sizeBytes ? ` · ${Math.round(row.sizeBytes / 1024)} KB` : ""}
                </span>,
                <span key={`${row.id}-added`} className="text-[12px]">
                  {row.uploadedOn}
                </span>,
              ])}
            />
          </Panel>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => (
              <article key={row.id} className="app-card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-[13px] leading-snug font-semibold text-ink">
                      {row.title}
                    </p>
                    {row.description ? (
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] text-slate-ink">
                        {row.description}
                      </p>
                    ) : null}
                  </div>
                  <Badge tone="teal">{typeLabels[row.type] ?? row.type}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {row.subject ? <Badge tone="grey">{row.subject}</Badge> : null}
                  {row.semester ? <Badge tone="grey">Semester {row.semester}</Badge> : null}
                </div>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="text-[11px] text-slate-ink">Added {row.uploadedOn}</span>
                  {row.href ? (
                    <a
                      href={row.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
                    >
                      <Icon name="download" className="h-3.5 w-3.5" /> Open
                    </a>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-ink">Ask the desk</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
