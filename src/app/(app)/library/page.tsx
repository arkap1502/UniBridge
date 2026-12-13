import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import {
  AddBookForm,
  BookRequestForm,
  BorrowButton,
  CancelHoldButton,
  HoldActions,
  RequestDecision,
  ReserveButton,
  ReturnButton,
  SendRemindersButton,
} from "@/components/app/library-actions";
import {
  ActionLink,
  Badge,
  EmptyState,
  Panel,
  Progress,
  StatCard,
  StatusPill,
  Table,
} from "@/components/app/ui";
import { getLibraryDeskStats, listBookRequests, listReservationQueue } from "@/lib/college/library-desk";
import { LIBRARY_ROLES } from "@/lib/college/access";
import { listCollegeBooks } from "@/lib/college/library";
import {
  BORROW_LIMIT,
  borrowedBooks,
  listReservations,
  myBookRequests,
  searchBooks,
} from "@/lib/student/library";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Library" };
export const dynamic = "force-dynamic";

type Params = Promise<{ q?: string; subject?: string; semester?: string; availability?: string }>;

function semesterOf(value?: string): number | undefined {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 10 ? parsed : undefined;
}

const fieldClass =
  "h-9 rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15";

function CatalogueSearch({ q, subject, semester }: { q?: string; subject?: string; semester?: number }) {
  return (
    <form method="get" className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder="Search title, author or ISBN"
        aria-label="Search books"
        className={`${fieldClass} w-[240px]`}
      />
      <input
        type="text"
        name="subject"
        defaultValue={subject}
        placeholder="Subject"
        aria-label="Subject"
        className={`${fieldClass} w-[150px]`}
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
        <Icon name="search" className="h-3.5 w-3.5" /> Search
      </button>
    </form>
  );
}

export default async function LibraryPage({ searchParams }: { searchParams: Params }) {
  const viewer = await getViewer();
  // Desk data (hold queues, borrower names) is for the library desk only; other
  // staff roles have no library link and are sent back to their overview.
  const isLibraryStaff = (LIBRARY_ROLES as readonly string[]).includes(viewer.context.user.role);
  if (!viewer.preview && viewer.isStaff && !isLibraryStaff) redirect("/college");
  const params = await searchParams;
  const collegeId = viewer.context.college?.id ?? "";

  const filters = {
    q: params.q?.trim() || undefined,
    subject: params.subject?.trim() || undefined,
    semester: semesterOf(params.semester),
  };

  const header = (
    <PageHeader
      eyebrow={viewer.isStaff ? "Institution" : "Campus"}
      title="Library"
      description={
        viewer.isStaff
          ? "Stock, holds and purchase requests for your college library."
          : "Search the catalogue, borrow what is on the shelf, and hold what is out."
      }
      initials={viewer.initials}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <ActionLink href="/library/resources" icon="bookOpen">
            Digital resources
          </ActionLink>
          {viewer.isStaff ? (
            <ActionLink href="/library/reports" icon="chart">
              Stock &amp; reports
            </ActionLink>
          ) : null}
          {viewer.isStaff ? null : (
            <ActionLink href="/library/loans" icon="clock">
              My loans
            </ActionLink>
          )}
        </div>
      }
    />
  );

  if (viewer.isStaff) {
    // listCollegeBooks already returns stats, so they are not queried twice.
    const [desk, catalogue, holds, requests] = await Promise.all([
      getLibraryDeskStats(collegeId),
      listCollegeBooks(collegeId, { ...filters, page: 1 }),
      listReservationQueue(collegeId),
      listBookRequests(collegeId),
    ]);
    const stats = catalogue.stats;
    const pendingRequests = requests.filter((row) => row.status === "PENDING");

    return (
      <>
        {header}

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="On loan"
            value={String(desk.onLoan)}
            icon="library"
            hint={`${stats.available} of ${stats.copies} copies on the shelf`}
          />
          <StatCard
            label="Overdue"
            value={String(desk.overdue)}
            icon="alert"
            tone="amber"
            hint={`${desk.dueSoon} due in the next 3 days`}
          />
          <StatCard
            label="Holds waiting"
            value={String(desk.pendingReservations + desk.readyReservations)}
            icon="clock"
            hint={`${desk.readyReservations} ready to collect`}
          />
          <StatCard
            label="Titles"
            value={String(stats.titles)}
            icon="bookOpen"
            hint={`${desk.resources} digital resources`}
          />
        </section>

        <section className="mt-4">
          <Panel padded={false}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
              <SectionHeading
                title="Inventory"
                description={`${catalogue.total} matching title${catalogue.total === 1 ? "" : "s"} · live stock`}
                className="mb-0"
              />
              <CatalogueSearch {...filters} />
            </div>
            <div className="mt-3">
              {catalogue.rows.length === 0 ? (
                <div className="px-5 pb-5">
                  <EmptyState
                    icon="library"
                    title="No titles match"
                    description="Clear the filters, or add the title once it is purchased."
                  />
                </div>
              ) : (
                <Table
                  caption="Library inventory"
                  head={["Title", "Category", "Shelf", "Copies", "Status"]}
                  rows={catalogue.rows.map((book) => [
                    <div key={book.id} className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">{book.title}</p>
                      <p className="text-[11.5px] text-slate-ink">{book.author ?? "Unknown author"}</p>
                    </div>,
                    <Badge key={`${book.id}-cat`} tone="grey">
                      {book.category ?? "Uncategorised"}
                    </Badge>,
                    <span key={`${book.id}-shelf`} className="text-[12px]">
                      {book.shelfLocation ?? "—"}
                    </span>,
                    <span key={`${book.id}-copies`} className="tabular font-medium">
                      {book.availableCopies}/{book.totalCopies}
                    </span>,
                    <StatusPill key={`${book.id}-status`} status={book.status} />,
                  ])}
                />
              )}
            </div>
            <div className="border-t border-line-soft px-5 py-3">
              <p className="text-[11.5px] text-slate-ink">
                Copies move with the total, so the count can never go negative.
              </p>
            </div>
          </Panel>
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <Panel padded={false}>
            <div className="px-5 pt-4">
              <SectionHeading
                title="Holds"
                description={`${holds.length} open reservation${holds.length === 1 ? "" : "s"}`}
                className="mb-0"
              />
            </div>
            <div className="mt-3">
              {holds.length === 0 ? (
                <div className="px-5 pb-5">
                  <EmptyState
                    icon="clock"
                    title="No holds"
                    description="Students can reserve a title once every copy is out."
                  />
                </div>
              ) : (
                <Table
                  caption="Open holds"
                  head={["Title", "Student", "Placed", "Action"]}
                  rows={holds.map((hold) => [
                    <div key={hold.id} className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-ink">{hold.title}</p>
                      <Badge tone={hold.status === "READY" ? "teal" : "amber"}>
                        {hold.status === "READY" ? "Ready" : "Pending"}
                      </Badge>
                    </div>,
                    <div key={`${hold.id}-who`}>
                      <p className="text-[12.5px] font-medium text-ink">{hold.studentName}</p>
                      <p className="text-[11px] text-slate-ink">{hold.rollNumber}</p>
                    </div>,
                    <span key={`${hold.id}-when`} className="text-[12px]">
                      {hold.placedOn}
                    </span>,
                    <HoldActions key={`${hold.id}-act`} reservationId={hold.id} status={hold.status} />,
                  ])}
                />
              )}
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel padded={false}>
              <div className="px-5 pt-4">
                <SectionHeading
                  title="Purchase requests"
                  description={`${pendingRequests.length} waiting for a decision`}
                  className="mb-0"
                />
              </div>
              <div className="mt-3">
                {requests.length === 0 ? (
                  <div className="px-5 pb-5">
                    <EmptyState
                      icon="plus"
                      title="No requests"
                      description="Students can ask for a title the library does not stock."
                    />
                  </div>
                ) : (
                  <Table
                    caption="Book requests"
                    head={["Title", "Student", "Status", "Action"]}
                    rows={requests.map((row) => [
                      <div key={row.id} className="min-w-0">
                        <p className="truncate text-[12.5px] font-semibold text-ink">{row.title}</p>
                        <p className="text-[11px] text-slate-ink">
                          {row.author ?? "Author not given"}
                          {row.semester ? ` · Sem ${row.semester}` : ""}
                        </p>
                      </div>,
                      <div key={`${row.id}-who`}>
                        <p className="text-[12.5px] font-medium text-ink">{row.studentName}</p>
                        <p className="text-[11px] text-slate-ink">{row.rollNumber}</p>
                      </div>,
                      <StatusPill key={`${row.id}-status`} status={row.status} />,
                      row.status === "PENDING" ? (
                        <RequestDecision key={`${row.id}-act`} requestId={row.id} />
                      ) : (
                        <span key={`${row.id}-done`} className="text-[11.5px] text-slate-ink">
                          Handled
                        </span>
                      ),
                    ])}
                  />
                )}
              </div>
            </Panel>

            <Panel>
              <SectionHeading
                title="Add a title"
                description="New stock appears in the catalogue immediately"
                className="mb-3"
              />
              <AddBookForm />
            </Panel>

            <Panel className="bg-amber-tint/50">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#b45309]">
                  <Icon name="bell" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[12.5px] font-semibold text-[#92400e]">
                    {desk.overdue} overdue · {desk.dueSoon} due soon
                  </p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#92400e]/80">
                    Nudge the students holding books past or near their due date. Each loan is
                    reminded once a day.
                  </p>
                  <div className="mt-2.5">
                    <SendRemindersButton due={desk.overdue + desk.dueSoon} />
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        </section>
      </>
    );
  }

  const [books, current, holds, requests] = await Promise.all([
    searchBooks(collegeId, filters),
    borrowedBooks(viewer.context.user.id),
    listReservations(viewer.context.user.id),
    myBookRequests(viewer.context.user.id),
  ]);
  const overdue = current.filter((row) => row.overdue).length;
  const pendingRequests = requests.filter((row) => row.status === "PENDING").length;

  return (
    <>
      {header}

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Books on loan"
          value={`${current.length} of ${BORROW_LIMIT}`}
          icon="library"
          hint={current.length === 0 ? "Nothing borrowed yet" : "Borrowing slots in use"}
        />
        <StatCard
          label="Overdue"
          value={String(overdue)}
          icon="alert"
          tone={overdue > 0 ? "amber" : "teal"}
          hint={overdue > 0 ? "Return these first — borrowing is paused" : "All clear"}
        />
        <StatCard
          label="Holds"
          value={String(holds.length)}
          icon="clock"
          hint="Titles you are waiting for"
        />
        <StatCard
          label="Requests"
          value={String(pendingRequests)}
          icon="plus"
          hint="Purchase requests with the desk"
        />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel padded={false}>
          <div className="px-5 pt-4">
            <SectionHeading
              title="Your books"
              description="A book can be returned from here once you are done with it"
              className="mb-0"
            />
          </div>
          <div className="mt-3">
            {current.length === 0 ? (
              <div className="px-5 pb-5">
                <EmptyState
                  icon="library"
                  title="No books borrowed yet"
                  description="Search the catalogue below to borrow a copy."
                />
              </div>
            ) : (
              <Table
                caption="Borrowed books"
                head={["Title", "Due", "Status", "Action"]}
                rows={current.map((book) => [
                  <div key={book.bookId}>
                    <p className="text-[13px] font-semibold text-ink">{book.title}</p>
                    <p className="text-[11.5px] text-slate-ink">{book.author ?? "Unknown author"}</p>
                  </div>,
                  <span key={`${book.bookId}-due`} className="tabular text-[12.5px] font-medium">
                    {book.dueLabel}
                  </span>,
                  <StatusPill key={`${book.bookId}-status`} status={book.overdue ? "Overdue" : "Active"} />,
                  <ReturnButton key={`${book.bookId}-return`} bookId={book.bookId} />,
                ])}
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line-soft px-5 py-3">
            <p className="text-[11.5px] text-slate-ink">
              {current.length} of {BORROW_LIMIT} borrow slots used
            </p>
            <Progress
              value={Math.round((current.length / BORROW_LIMIT) * 100)}
              className="max-w-[120px] flex-1"
            />
          </div>
        </Panel>

        <Panel className="bg-ink text-white">
          <div>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-teal">
              <Icon name="sparkles" />
            </span>
            <h2 className="mt-3 text-[17px] font-bold">Need a book we don&apos;t have?</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/60">
              Ask the desk to add it to the next purchase list. You will get a notification when
              they decide.
            </p>
          </div>
          <div className="mt-4">
            <BookRequestForm />
          </div>
        </Panel>
      </section>

      {holds.length > 0 ? (
        <section className="mt-4">
          <Panel padded={false}>
            <div className="px-5 pt-4">
              <SectionHeading title="Your holds" description="Reserved titles" className="mb-0" />
            </div>
            <div className="mt-3">
              <Table
                caption="Your holds"
                head={["Title", "Placed", "Status", "Action"]}
                rows={holds.map((hold) => [
                  <div key={hold.id}>
                    <p className="text-[12.5px] font-semibold text-ink">{hold.title}</p>
                    <p className="text-[11px] text-slate-ink">{hold.author ?? "Unknown author"}</p>
                  </div>,
                  <span key={`${hold.id}-on`} className="text-[12px]">
                    {hold.placedOn}
                  </span>,
                  <StatusPill key={`${hold.id}-status`} status={hold.status} />,
                  <CancelHoldButton key={`${hold.id}-cancel`} reservationId={hold.id} />,
                ])}
              />
            </div>
          </Panel>
        </section>
      ) : null}

      <section className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeading
            title="Catalogue"
            description={`${books.length} title${books.length === 1 ? "" : "s"} available to your college`}
          />
          <CatalogueSearch {...filters} />
        </div>
        {books.length === 0 ? (
          <EmptyState
            icon="search"
            title="No titles match"
            description="Try a different subject or semester, or request the book above."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {books.map((book) => (
              <article key={book.id} className="app-card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-[13px] leading-snug font-semibold text-ink">
                      {book.title}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-slate-ink">
                      {book.author ?? "Unknown author"}
                    </p>
                  </div>
                  <StatusPill status={book.status} />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Badge tone="grey">{book.category ?? "General"}</Badge>
                  <Badge tone="grey">Shelf {book.shelf ?? "—"}</Badge>
                </div>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <span className="text-[11px] text-slate-ink">
                    {book.availableCopies} of {book.totalCopies} free
                  </span>
                  {book.availableCopies > 0 ? (
                    <BorrowButton bookId={book.id} />
                  ) : (
                    <ReserveButton bookId={book.id} />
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
