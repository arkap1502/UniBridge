import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import {
  ActionLink,
  Badge,
  EmptyState,
  FilterPills,
  Panel,
  Progress,
  StatCard,
  StatusPill,
  Table,
} from "@/components/app/ui";
import { libraryPicks, studentBorrowed } from "@/lib/app-data";
import { books, libraryStats } from "@/lib/deck-data";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Library" };
export const dynamic = "force-dynamic";

const searchBox = (
  <div className="relative w-full max-w-[360px]">
    <Icon
      name="search"
      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
    />
    <input
      type="search"
      placeholder="Search title, author or ISBN"
      aria-label="Search books"
      className="h-10 w-full rounded-xl border border-line bg-white pr-3.5 pl-10 text-[13px] text-ink outline-none transition placeholder:text-muted hover:border-[#cbd5e1] focus:border-teal focus:ring-4 focus:ring-teal/15"
    />
  </div>
);

export default async function LibraryPage() {
  const viewer = await getViewer();

  return (
    <>
      <PageHeader
        eyebrow={viewer.isStaff ? "Institution" : "Campus"}
        title="Library"
        description={
          viewer.isStaff
            ? "Catalogue, issue books and keep an eye on overdue copies across departments."
            : "Your borrowed books, due dates and picks from the college catalogue."
        }
        initials={viewer.initials}
        actions={
          viewer.isStaff ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition hover:bg-mist"
              >
                <Icon name="upload" className="h-3.5 w-3.5" /> Import CSV
              </button>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3 text-[12.5px] font-semibold text-white transition hover:bg-ink-soft"
              >
                <Icon name="library" className="h-3.5 w-3.5" /> Issue book
              </button>
              <button
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep"
              >
                <Icon name="plus" className="h-3.5 w-3.5" /> Add book
              </button>
            </div>
          ) : (
            <ActionLink href="/jobs" icon="briefcase">
              Placement reads
            </ActionLink>
          )
        }
      />

      <section className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {searchBox}
        <FilterPills
          items={[
            { label: "All", count: 4120 },
            { label: "Computer science", count: 820 },
            { label: "Medical", count: 640 },
            { label: "Management", count: 510 },
          ]}
          active="All"
        />
      </section>

      <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {libraryStats.map((stat, index) => (
          <StatCard
            key={stat.label}
            label={stat.label}
            value={stat.value}
            icon={index === 0 ? "library" : index === 1 ? "checkCircle" : index === 2 ? "alert" : "clock"}
            tone={index === 2 || index === 3 ? "amber" : "teal"}
            hint={
              index === 0
                ? "across 6 departments"
                : index === 1
                  ? "94% available"
                  : index === 2
                    ? "reserved by students"
                    : "needs a reminder"
            }
          />
        ))}
      </section>

      {viewer.isStaff ? (
        <>
          <section className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Panel padded={false}>
              <div className="flex items-center justify-between px-5 pt-4">
                <SectionHeading title="Inventory" description="Live stock by title" className="mb-0" />
                <button type="button" className="inline-flex items-center gap-1 text-[12px] font-semibold text-teal-deep hover:underline">
                  <Icon name="filter" className="h-3.5 w-3.5" /> Filters
                </button>
              </div>
              <div className="mt-3">
                <Table
                  caption="Library inventory"
                  head={["Title", "Category", "Copies", "Status", ""]}
                  rows={books.map((book) => [
                    <div key={book.title} className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">{book.title}</p>
                      <p className="text-[11.5px] text-slate-ink">{book.author}</p>
                    </div>,
                    <Badge key={`${book.title}-cat`} tone="grey">
                      {book.category}
                    </Badge>,
                    <span key={`${book.title}-copies`} className="tabular font-medium">
                      {book.copies}
                    </span>,
                    <StatusPill key={`${book.title}-status`} status={book.status} />,
                    <button
                      key={`${book.title}-action`}
                      type="button"
                      className="rounded-lg px-2 py-1 text-[12px] font-semibold text-slate-ink hover:bg-mist hover:text-ink"
                    >
                      Edit
                    </button>,
                  ])}
                />
              </div>
            </Panel>

            <div className="space-y-4">
              <Panel>
                <SectionHeading title="Today at the desk" description="14 issued · 3 returned" className="mb-3" />
                <ul className="space-y-2.5">
                  {[
                    { title: "Database System Concepts", who: "Riya Sharma · 2024CS0147", due: "18 Nov" },
                    { title: "Gray's Anatomy", who: "Fatima Sheikh · 2024NU0031", due: "22 Nov" },
                    { title: "Principles of Management", who: "Meera Iyer · 2022MB0044", due: "25 Nov" },
                  ].map((row) => (
                    <li key={row.title} className="rounded-xl border border-line-soft bg-mist/50 px-3 py-2.5">
                      <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-ink">{row.who}</p>
                      <p className="mt-1 text-[11px] font-medium text-teal-deep">Due {row.due}</p>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel className="bg-amber-tint/50">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#b45309]">
                    <Icon name="alert" className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[12.5px] font-semibold text-[#92400e]">38 overdue copies</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#92400e]/80">
                      Send a reminder to the 38 students holding books past their due date.
                    </p>
                    <button
                      type="button"
                      className="mt-2.5 inline-flex h-8 items-center rounded-lg bg-[#92400e] px-2.5 text-[11.5px] font-semibold text-white"
                    >
                      Send reminders
                    </button>
                  </div>
                </div>
              </Panel>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
            <Panel padded={false}>
              <div className="px-5 pt-4">
                <SectionHeading
                  title="Your books"
                  description="Return by the due date to keep your library score clean"
                  className="mb-0"
                />
              </div>
              <div className="mt-3">
                <Table
                  caption="Borrowed books"
                  head={["Title", "Due", "Status"]}
                  rows={studentBorrowed.map((book) => [
                    <div key={book.title}>
                      <p className="text-[13px] font-semibold text-ink">{book.title}</p>
                      <p className="text-[11.5px] text-slate-ink">{book.author}</p>
                    </div>,
                    <span key={`${book.title}-due`} className="tabular text-[12.5px] font-medium">
                      {book.due}
                    </span>,
                    <StatusPill
                      key={`${book.title}-status`}
                      status={book.status === "Overdue" ? "Overdue" : "Active"}
                    />,
                  ])}
                />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line-soft px-5 py-3">
                <p className="text-[11.5px] text-slate-ink">3 of 4 borrow slots used</p>
                <Progress value={75} className="max-w-[120px] flex-1" />
              </div>
            </Panel>

            <Panel className="flex flex-col justify-between bg-ink text-white">
              <div>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-teal">
                  <Icon name="sparkles" />
                </span>
                <h2 className="mt-3 text-[17px] font-bold">Need a book we don&apos;t have?</h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/60">
                  Request a title and the library desk will add it to the next purchase list.
                </p>
              </div>
              <button
                type="button"
                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-teal text-[13px] font-semibold text-white transition hover:bg-teal-deep"
              >
                <Icon name="plus" className="h-4 w-4" /> Request a book
              </button>
            </Panel>
          </section>

          <section className="mt-6">
            <SectionHeading
              title="Picked for your course"
              description="Computer Science · recommended by your department"
              action={
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-teal-deep">
                  Browse catalogue <Icon name="chevronRight" className="h-3.5 w-3.5" />
                </span>
              }
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {libraryPicks.map((book) => (
                <article key={book.title} className="app-card-interactive flex flex-col p-4">
                  <div className="flex h-24 items-center justify-center rounded-xl bg-gradient-to-br from-teal-tint to-mist">
                    <Icon name="bookOpen" className="h-8 w-8 text-teal-deep/60" />
                  </div>
                  <p className="mt-3 line-clamp-2 text-[12.5px] leading-snug font-semibold text-ink">
                    {book.title}
                  </p>
                  <p className="mt-1 text-[11.5px] text-slate-ink">{book.author}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <Badge tone="grey">Shelf {book.shelf}</Badge>
                    <span className="text-[11px] font-semibold text-teal-deep">Available</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {studentBorrowed.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon="library"
                title="No books borrowed yet"
                description="Search the catalogue to find course readings and place a hold."
              />
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
