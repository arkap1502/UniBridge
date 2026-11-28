import type { Metadata } from "next";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { Icon } from "@/components/app/icons";
import { CancelHoldButton, ReturnButton } from "@/components/app/library-actions";
import { ActionLink, Badge, EmptyState, Panel, StatusPill, Table } from "@/components/app/ui";
import { BORROW_LIMIT, borrowedBooks, listReservations, loanHistory, myBookRequests } from "@/lib/student/library";
import { requireStudent } from "@/lib/viewer";

export const metadata: Metadata = { title: "My loans" };
export const dynamic = "force-dynamic";

export default async function LoansPage() {
  const viewer = await requireStudent();
  const studentId = viewer.context.user.id;

  const [current, holds, history, requests] = await Promise.all([
    borrowedBooks(studentId),
    listReservations(studentId),
    loanHistory(studentId),
    myBookRequests(studentId),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Campus"
        title="My loans"
        description="Everything you have borrowed, what is waiting, and your borrowing history."
        initials={viewer.initials}
        actions={
          <ActionLink href="/library" icon="library">
            Back to library
          </ActionLink>
        }
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Panel padded={false}>
          <div className="px-5 pt-4">
            <SectionHeading
              title="On loan"
              description={`${current.length} of ${BORROW_LIMIT} borrowing slots used`}
              className="mb-0"
            />
          </div>
          <div className="mt-3">
            {current.length === 0 ? (
              <div className="px-5 pb-5">
                <EmptyState
                  icon="library"
                  title="Nothing on loan"
                  description="Borrow a title from the catalogue and it will show up here."
                />
              </div>
            ) : (
              <Table
                caption="Current loans"
                head={["Title", "Due", "Days left", "Status", "Action"]}
                rows={current.map((loan) => [
                  <div key={loan.issueId}>
                    <p className="text-[13px] font-semibold text-ink">{loan.title}</p>
                    <p className="text-[11.5px] text-slate-ink">{loan.author ?? "Unknown author"}</p>
                  </div>,
                  <span key={`${loan.issueId}-due`} className="tabular text-[12.5px] font-medium">
                    {loan.dueLabel}
                  </span>,
                  <span key={`${loan.issueId}-left`} className="tabular text-[12.5px]">
                    {loan.overdue ? `${Math.abs(loan.daysLeft)} late` : `${loan.daysLeft} days`}
                  </span>,
                  <StatusPill key={`${loan.issueId}-status`} status={loan.overdue ? "Overdue" : "Active"} />,
                  <ReturnButton key={`${loan.issueId}-return`} bookId={loan.bookId} />,
                ])}
              />
            )}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel padded={false}>
            <div className="px-5 pt-4">
              <SectionHeading
                title="Holds"
                description="Titles reserved while every copy is out"
                className="mb-0"
              />
            </div>
            <div className="mt-3">
              {holds.length === 0 ? (
                <div className="px-5 pb-5">
                  <EmptyState
                    icon="clock"
                    title="No holds"
                    description="Reserve an out-of-stock title and the desk will set a copy aside."
                  />
                </div>
              ) : (
                <Table
                  caption="Your holds"
                  head={["Title", "Placed", "Status", ""]}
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
              )}
            </div>
          </Panel>

          <Panel padded={false}>
            <div className="px-5 pt-4">
              <SectionHeading
                title="Purchase requests"
                description="Titles you asked the library to buy"
                className="mb-0"
              />
            </div>
            <div className="mt-3">
              {requests.length === 0 ? (
                <div className="px-5 pb-5">
                  <EmptyState
                    icon="plus"
                    title="No requests yet"
                    description="Ask for a title from the library page."
                  />
                </div>
              ) : (
                <Table
                  caption="Your book requests"
                  head={["Title", "Asked", "Status"]}
                  rows={requests.map((request) => [
                    <div key={request.id}>
                      <p className="text-[12.5px] font-semibold text-ink">{request.title}</p>
                      <p className="text-[11px] text-slate-ink">
                        {request.author ?? "Author not given"}
                      </p>
                    </div>,
                    <span key={`${request.id}-on`} className="text-[12px]">
                      {request.requestedOn}
                    </span>,
                    <StatusPill key={`${request.id}-status`} status={request.status} />,
                  ])}
                />
              )}
            </div>
          </Panel>
        </div>
      </section>

      <section className="mt-4">
        <Panel padded={false}>
          <div className="flex items-center justify-between px-5 pt-4">
            <SectionHeading
              title="History"
              description="Books you have returned"
              className="mb-0"
            />
            <span className="inline-flex items-center gap-1 text-[11.5px] text-slate-ink">
              <Icon name="clock" className="h-3.5 w-3.5" /> Last 50 loans
            </span>
          </div>
          <div className="mt-3">
            {history.length === 0 ? (
              <div className="px-5 pb-5">
                <EmptyState
                  icon="clock"
                  title="No history yet"
                  description="Returned books are kept here for your records."
                />
              </div>
            ) : (
              <Table
                caption="Loan history"
                head={["Title", "Issued", "Due", "Returned", "Outcome"]}
                rows={history.map((row) => [
                  <div key={row.issueId}>
                    <p className="text-[12.5px] font-semibold text-ink">{row.title}</p>
                    <p className="text-[11px] text-slate-ink">{row.author ?? "Unknown author"}</p>
                  </div>,
                  <span key={`${row.issueId}-issued`} className="text-[12px]">
                    {row.issuedOn}
                  </span>,
                  <span key={`${row.issueId}-due`} className="text-[12px]">
                    {row.dueOn}
                  </span>,
                  <span key={`${row.issueId}-returned`} className="text-[12px]">
                    {row.returnedOn ?? "—"}
                  </span>,
                  <Badge key={`${row.issueId}-outcome`} tone={row.overdue ? "red" : "green"}>
                    {row.overdue ? "Returned late" : "On time"}
                  </Badge>,
                ])}
              />
            )}
          </div>
        </Panel>
      </section>
    </>
  );
}
