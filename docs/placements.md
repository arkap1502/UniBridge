# Placement Workspace

| | |
|---|---|
| Status | Implemented for the college placement screens; updated 13 December 2026 |
| Screens | `/college/placements`, placement cards on `/college` |
| APIs | `/api/v1/college/placements`, `/api/v1/college/placements/[id]`, `/api/v1/college/placements/[id]/applicants`, `/api/v1/college/applications/[id]` |
| Related docs | `PRD.md` (section 6.4.1), `Techspec.md`, `Schema.md`, `Tracker.md` |

The placement cell publishes drives, reviews applicants and records outcomes without leaving the
college dashboard. This document records what the screens do, which records they read and write,
and the rules the server enforces.

## 1. Who can use the workspace

Every college screen is staff-only: `requireStaff` sends a signed-in student back to
`/dashboard`. Inside the workspace, `PLACEMENT_ROLES` (`COLLEGE_ADMIN` and `PLACEMENT`) may
publish drives, close them and move applications. `FACULTY` and `LIBRARIAN` can open the same
page and see the board, but the publish form and the close and status controls are replaced with a
short note. The API repeats the role check, so hiding a button is convenience and never the
control.

## 2. College scoping

The college id always comes from the signed-in staff session, never from the URL or the
request body. `getPlacementBoard` filters every opportunity by that id, and both `updateDrive` and
`setApplicationStatus` look the record up by id and college together. A staff member who copies a
drive id from another college receives a 404 rather than a partial view. Applicants are loaded
through the drive's own id, so the same rule protects the student rows.

## 3. The board query

The page calls `getPlacementBoard(collegeId, filters)` on the server. The function reads
up to 50 opportunities with only the fields the board needs, plus the status of each application.
Drives are ordered by open state first, then by the nearest deadline, then by creation time, so the
next action sits at the top. The query is bounded because the screen is a working desk, not an
archive; older drives remain in the database for reporting.

## 4. Headline statistics

The four cards above the list answer different questions:

| Card | Rule |
|------|------|
| Open drives | Opportunities with `isOpen` true and no deadline or a deadline today or later |
| Applications | Applications created in the last seven days |
| Shortlisted | Applications currently in `SHORTLISTED` |
| Offers | Applications in `OFFERED` plus `JOINED` |

`stats.placed` counts only `JOINED` and is used by the college overview. The separate
`counts.open`, `counts.closed` and `counts.total` values drive the filter tabs.

## 5. Search

The search field writes a single `q` query parameter and submits as a normal GET form, so
the result is linkable and survives a refresh. On the server, `placementQuerySchema` trims the
value, caps it at 80 characters and turns an empty string into undefined. The service matches it
against the role title, the employer name and the domain with case-insensitive contains. Search is
combined with the status tab through Prisma's `AND`, rather than replacing it.

## 6. Open and closed views

The three tabs are All drives, Open and Closed. "Open" means the drive is flagged open and
its deadline has not passed. "Closed" covers both a drive the placement cell closed by hand and a
drive whose deadline has passed. Each tab carries its own count, taken from the same college-wide
queries, so a filtered list never changes the numbers. Clearing the filters returns to the plain
`/college/placements` URL.

## 7. Deadline expiry

A drive is not deleted when its deadline passes. If the record still has `isOpen` true but
`applyBy` is before today, the card shows an amber "Expired" pill instead of "Open", and the drive
is excluded from the open-drive card and from the Open tab. It remains visible under All drives and
Closed, where the placement cell can reopen it by extending the deadline or closing it properly.
The college overview only shows drives that are both open and unexpired.

## 8. The application funnel

The funnel panel shows Applied, Shortlisted, Interview, Offered and Joined. Each bar is
drawn relative to the Applied count, so the shape reads as a conversion path rather than five
unrelated totals. Rejected and withdrawn applications are deliberately left out of the funnel:
they are outcomes, not stages. When there are no applications, every bar is zero-width and the
panel still renders, which makes an empty term look empty rather than broken.

## 9. Required drive fields

A new drive needs four fields before the server accepts it: the role title (3 to 120
characters), the employer name (2 to 120), the type (`JOB` or `INTERNSHIP`) and a description of at
least 20 characters. The description limit is 4,000 characters, enough for responsibilities,
eligibility and process notes without turning the card into a document. The form marks the same
fields required in the browser, but the shared Zod schema is the authority.

## 10. Optional drive fields

The remaining fields are optional: domain, required skills (at most 15, entered as a
comma-separated list), minimum score (0-100), graduation year (2000-2100), location, work mode
(`ONSITE`, `REMOTE` or `HYBRID`), pay text, apply-by date in `YYYY-MM-DD`, and an information link.
The link must start with `https://`. These values feed eligibility and the match breakdown the
student sees, so an empty field means "no constraint" rather than "unknown".

## 11. Validation and errors

All input is parsed with the Zod schemas in `src/lib/validation/college.ts` before a
service runs. A bad request returns 422 with a message and a list of field errors; the client shows
the first readable message next to the form. JSON bodies are capped at 32 KiB and must declare a
JSON content type. Internal errors are logged on the server and reach the browser only as a
generic message, so SQL details and stack traces never appear in the UI.

## 12. Write protection

Every state-changing call passes through the same sequence: CSRF token check,
same-origin check, session and role check, Zod validation, then the service. Reads use the
`collegeRead` limit, writes use `collegeWrite`, and search uses its own bucket. The client fetches a
CSRF token once per page, retries once if a rotated secret produces `CSRF_INVALID`, and never stores
the token in local storage.

## 13. Closing and reopening

The person who owns the drive can close or reopen it from the card. The client sends
`PATCH /api/v1/college/placements/[id]` with `{ "isOpen": false }` or `{ "isOpen": true }`, then
refreshes the server component. The service confirms the drive belongs to the staff member's
college, applies the partial update accepted by `opportunityUpdateSchema`, and writes a
`college.placement.updated` audit entry. Closing never removes applications or history.

## 14. What students see

Students never call the college endpoints. The student jobs API (`/api/v1/student/jobs`)
lists only drives from their own college with `isOpen` true, and the match engine marks a drive
ineligible once its deadline has passed. Closing a drive here therefore removes it from the student
list without any extra work, while the applications already received stay intact for the placement
cell.

The student side is built at API level: list with match reasons, detail, save, apply with
eligibility checks, withdraw and "My applications" (`src/lib/student/jobs.ts`). What is not built is
the screen: `/jobs`, `/jobs/[id]` and `/applications` still render design deck data. Connecting them
is the next step. There is also no PDF copy of the resume; the application stores a resume key.

## 15. The applicant drawer

Applicants open in a right-hand dialog without leaving the board. The drawer appears only
when a drive is selected and loads
`/api/v1/college/placements/[id]/applicants` on demand, so the first page paint does not wait for
application rows. Escape and a click on the dimmed backdrop close it. The list is scrollable, and
the header keeps the drive title, company and open state in view while the body moves.

## 16. Applicant fields

Each applicant row carries the student's name, roll number, department and course; the
match score captured when they applied; the application status; the date they applied; and their
cover note when one was written. A missing match score is shown as a dash rather than zero, because
zero is a real score. The note is rendered as plain text, never as HTML.

## 17. Applicant ordering

Applicants are ordered by the match score recorded at apply time, highest first, then by
the oldest application. This puts the strongest fit at the top of the drawer while preserving a
stable order for equal scores. The ordering uses the snapshot rather than a freshly computed score,
so a student's later practice does not silently reshuffle an already reviewed list.

## 18. Withdrawn applications

A withdrawn application stays in the drawer with a grey "Withdrawn" pill and its original
applied date. The status control and the "Mark placed" button disappear, because moving a
withdrawn application forward would contradict the student's decision. The server enforces the same
rule with a 409 `APPLICATION_WITHDRAWN` response. The only accepted recovery is the student
applying again where the drive still permits it; the placement cell cannot resurrect the row.

## 19. Status vocabulary

Application statuses are `APPLIED`, `SHORTLISTED`, `INTERVIEW`, `OFFERED`, `REJECTED` and
`JOINED`. `WITHDRAWN` is produced by the student flow and is intentionally absent from the update
schema. The status control sends one of the six writable values, the service stores it together
with the staff user id in `statusUpdatedBy`, and the UI renders a text label plus a coloured dot so
the meaning does not depend on colour alone.

## 20. Marking a student placed

"Mark placed" is a shortcut for moving an application to `JOINED`. It is offered on every
non-withdrawn row that is not already joined. A joined application counts toward `stats.placed`,
contributes to the Offers card and the Joined funnel stage, and appears in the college overview's
placed count. The separate "Offered" status records an accepted offer that has not yet started, so
the two numbers can be reported apart.

## 21. Notifications

Every status change creates an in-app notification for the student. The title names the
employer and the new status, the body uses the optional staff note or a default sentence naming the
role, and the link sends the student to `/applications`. Notifications are written in the same
request as the application update, so a success response means both rows exist. Email delivery is a
separate concern and is not attempted from this path.

## 22. Audit logging

Three sensitive actions write to the audit log: publishing a drive
(`college.placement.created`), updating one (`college.placement.updated`) and changing an
application status (`college.application.status_changed`). Each entry records the actor, the target
id, a short detail such as the changed field list or the old and new status, and a success outcome.
The audit table is append-only by database permission, so the history cannot be edited from the
application.

## 23. CSV export

The Export button builds a CSV in the browser from the drives currently on screen: company,
role, type, domain, location, work mode, status, closing date, applications, shortlisted,
interview and offered counts. Values are quoted when they contain a comma, quote or newline, and
the file is named with the current date. Nothing is sent to the server, so an export cannot be used
to widen access beyond what the board already shows.

## 24. Empty, loading and error states

An empty college sees a single empty state with a link to the publish form. A search or
filter with no matches gets a different message that points back to clearing the filters. The
applicant drawer says "Loading applicantsâ€¦" while the request is open, shows a focused empty state
when no one has applied, and prints inline errors without discarding rows already loaded. Failures
in the publish form keep the typed values so the officer does not retype a description.

## 25. Accessibility

The applicant drawer uses `role="dialog"`, `aria-modal`, a labelled heading and a close
button with an explicit label. Escape closes it. Search inputs, the publish fields and the status
select all have labels; the status select also has a screen-reader-only label naming the student.
Status is never communicated by colour alone. The remaining gap is a full focus trap and returning
focus to the button that opened the drawer.

## 26. College overview integration

`/college` calls the same board function, so the overview cannot drift from the placement
page. The "Open placement drives" card uses `stats.openDrives` and its hint shows the closed count;
the "Students placed" card uses `stats.placed`. The placement panel lists the first three open,
unexpired drives, labels near deadlines "Closing soon", and draws each bar as the share of
applications already shortlisted. With no live drives, it explains how to publish one.

## 27. Manual verification

The workspace was checked against the development database on 1 December 2026:

- `npm run typecheck` passed.
- `npm run build` passed and listed `/college/placements` as a dynamic route.
- Signing in as the demo college officer returned the live board with five drives and the
  expected application counts.
- Publishing a test drive returned 201, closing it returned the updated flag, and searching for
  it under the Closed tab returned one match.
- The applicant endpoint returned the seeded applicant, and two status updates moved the row
  `APPLIED â†’ SHORTLISTED â†’ APPLIED` with the student notification and audit rows written.
- `/college`, `/college/placements?status=OPEN` and `/college/placements?q=Nova` all returned 200.

The repository has no automated test runner configured yet, so these were manual API and page
checks rather than a committed test suite.

## 28. Known gaps and next steps

The current workspace intentionally stops short of a full placement suite. Editing every
field of an existing drive is supported by the PATCH endpoint but has no form yet; the UI only
closes and reopens. There is no delete, bulk CSV import, or pagination beyond the 50 most relevant
drives. The drawer needs a focus trap and focus return. Automated tests for publishing, closing,
applicant access and status transitions should be added with the shared test setup before the
placement cell depends on this in production.

Two gaps closed since the first version of this note: the student jobs API now exists (section 14),
and applications can be withdrawn by the student. Three gaps remain on the student side: the jobs
and applications screens still show deck data, no PDF copy of the resume is generated at apply time,
and match scores are computed on each read rather than stored.
