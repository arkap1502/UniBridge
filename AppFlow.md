# Application Flow: UniBridge

| | |
|---|---|
| Version | 0.3 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Techspec.md, UniBridge_Schema.md |

> **Current build (13 December 2026).** Routes are not prefixed with `/student` or `/college/library`: student screens sit at the top level (`/dashboard`, `/jobs`, `/library`), and the college library is the staff view of `/library`. Screens with **live** data read from the database. Screens marked **mock** still show design samples from `src/lib/app-data.ts` and `src/lib/deck-data.ts`; their APIs exist and are listed in `Techspec.md`.

This document shows how each person moves through the website: what they see, what they can do, and what happens next.

---

## 1. Big Picture

```mermaid
flowchart TD
  A[Landing page] --> B{Choose role}
  B --> S[Student]
  B --> C[College]
  S --> S1[Register + verify email]
  S1 --> S2[College approves student]
  S2 --> S3[Student dashboard]
  C --> C1[Register + verify email]
  C1 --> C2[Platform team approves college]
  C2 --> C3[College dashboard]
  C3 -->|posts jobs, videos, books| S3
  S3 -->|progress, applications| C3
```

## 2. Registration and Login

> **Current build (13 December 2026).** Registration, email verification, login with College ID + Student ID or Staff ID + password, generic errors, rate limits and password reset are live. MFA is not built, so the "MFA required?" step does not run. College approval by the platform team is not built: a new college stays `PENDING` and an operator must change its status in the database.

```mermaid
flowchart TD
  R[Open Register page] --> RR[Pick role: Student / College]
  RR --> F[Fill role-specific form]
  F --> V[Server validates input]
  V -->|invalid| F
  V --> E[Send verification email]
  E --> L[Click link in email]
  L --> AP{Needs approval?}
  AP -->|Student| SC[Waiting for college approval]
  AP -->|College| PA[Waiting for platform team approval]
  AP -->|Approved| LG[Login]
  SC --> LG
  PA --> LG
  LG --> M{MFA required?}
  M -->|Yes| T[Enter 6-digit code]
  M -->|No| D[Role dashboard]
  T --> D
```

**Rules**
- Login errors never say whether the ID or password was wrong.
- After too many failed attempts the account is slowed down and the owner is emailed.
- Forgot password: email link, valid 30 minutes, one use.

### Login page

```mermaid
flowchart TD
  L[Login page] --> R{Select role}
  R -->|Student| S[College ID + Student ID + Password]
  R -->|College staff| C[College ID + Staff ID + Password]
  S --> V[Server checks college, member ID, password, account status]
  C --> V
  V -->|Any part wrong| E[Same generic error]
  V -->|Correct| M{MFA required?}
  M -->|Yes| T[Enter 6-digit code] --> D[Role dashboard]
  M -->|No| D
```

| Role tab | Field 1 | Field 2 | Field 3 |
|----------|---------|---------|---------|
| Student | College ID (`COL-...`) | Student ID | Password |
| College staff | College ID (`COL-...`) | Staff ID | Password |

The College ID field can show the college's name after the user types the code, so they can confirm it is the right one. Links on the page: Forgot password, Forgot my ID (sent to the registered email), Register.

## 3. Student Flow

```mermaid
flowchart TD
  SD[Student dashboard] --> RB[Resume builder]
  SD --> DT[Daily test]
  SD --> PR[Progress]
  SD --> LV[Learn: videos and notes]
  SD --> LB[Library]
  SD --> ME[Meet: video room]
  SD --> JB[Jobs for you]
  SD --> AP[My applications]
  SD --> NT[Notifications]
  RB --> RB1[Fill sections] --> RB2[Preview] --> RB3[Download PDF]
  DT --> DT1[Pick domain first time] --> DT2[Answer questions] --> DT3[See score and explanations] --> PR
  DT3 -->|scores change| JB
  LV --> LV1[Choose course] --> LV2[Watch video] --> LV3[Progress saved]
  LB --> LB1[Search or filter] --> LB2[See In stock / Out of stock]
  JB --> JB1[Ranked jobs with match %] --> JB2[Open job] --> JB3[Apply]
  AP --> AP1[Track status]
```

### Student pages

| Page | Route | Purpose | Live data? |
|------|-------|---------|------------|
| Dashboard | `/dashboard` | Summary, streak, matched jobs, notices | Mock |
| Resume | `/resume` | Build, preview, download | Mock (API exists; no PDF yet) |
| Daily test | `/daily-test` | Today's questions | Mock (API exists) |
| Progress | `/progress` | Scores, topics, history | Mock (API exists) |
| Learn | `/learn` | Courses and videos | Mock (API exists) |
| Library | `/library` | Search, borrow, hold, request, stock | Live |
| My loans | `/library/loans` | Borrowed, returned and requested books | Live |
| Digital resources | `/library/resources` | Notes, question papers, journals | Live |
| Meet | `/meet` | Create or join a video room | Live |
| Meeting room | `/meet/[code]` | The call itself | Live |
| Jobs for you | `/jobs` | Ranked jobs, search, filters | Mock (API exists) |
| Job details | `/jobs/[id]` | Description, "Why you match", apply | Mock (API exists) |
| My applications | `/applications` | Status of every application | Mock (API exists) |
| Privacy | `/privacy` | What data is used for matching and who can see it | Live text, mock toggles |

There is no student profile page yet. The profile API at `/api/v1/student/profile` reads and updates the domain and job preferences.

## 3A. Meetings

```mermaid
flowchart TD
  M[/meet/] --> C[Create a room: give it a title]
  C --> L[Get a code like abc-defg-hij]
  L --> S[Share the code or link]
  S --> J[Another member of the same college opens /meet/code]
  J --> F[Enter the room: camera and microphone prompt]
  F --> P[Peers connect through WebRTC]
  P --> E[Host or staff ends the room]
  P --> X[Member leaves the room]
```

| Area | Rule |
|------|------|
| Who can join | Any active account at an approved college. The room is found by code **inside the caller's college only** |
| Size | Up to 20 present participants; a participant counts as present for 25 seconds after the last poll |
| Media | Audio and video go directly between browsers. The server stores only presence and connection signals |
| Signals | Rows are deleted after two minutes. No recording, no transcript |
| Ending | The host or any staff member can end the room; every participant's next poll returns 409 `MEETING_ENDED` |
| Rate limits | 300 polls and 120 writes per minute per user |

| Page | Route |
|------|-------|
| Room list and create form | `/meet` (students and staff) |
| The call | `/meet/[code]` |

## 4. Smart Job Matching Flow

```mermaid
flowchart LR
  E1[Daily test submitted] --> Q[Queue: recompute matches]
  E2[Resume or preferences changed] --> Q
  E3[New or edited job] --> Q
  N[Nightly refresh] --> Q
  Q --> W[Worker scores each job for the student]
  W --> H{Eligible?}
  H -->|No| X[Hide or mark Not eligible + show gap]
  H -->|Yes| S[Store score + reasons]
  S --> J[Jobs for you page, sorted by match]
```

**Score recipe:** domain fit 30%, skills fit 25%, performance 20%, progress 15%, eligibility and preferences 10%.

> **Current build (13 December 2026).** Scores are computed when the jobs list or a job page is read; there is no worker, queue or stored recommendation table. The API at `/api/v1/student/jobs` sorts eligible jobs first, then by score. The `/jobs` screen still shows design data.

### "Jobs for you" screen

| Area | What the student sees |
|------|----------------------|
| Left panel | Match profile: domain, average score, streak, weak topic; sort and filters |
| Job cards | Title, employer, location, type, reason chips, match percentage, Apply button |
| Search bar | Keyword search with domain, type, location, work mode, deadline, and minimum match filters |
| Empty state | "No matches yet. Take today's test or complete your resume to improve matches." |

## 5. Apply Flow

```mermaid
flowchart TD
  J[Open job] --> M[Read "Why you match"]
  M --> Q{Eligible?}
  Q -->|No| G[See what to improve] --> J2[Back to Jobs for you]
  Q -->|Yes| A[Choose resume + optional note]
  A --> C[Confirm Apply]
  C --> S[Save application + PDF copy of resume]
  S --> N1[Notify placement cell]
  S --> N2[Show in My applications]
```

### Application statuses

```mermaid
flowchart LR
  A[Applied] --> B[Shortlisted] --> C[Interview] --> D[Offered] --> E[Joined]
  A --> X[Rejected]
  B --> X
  C --> X
  A --> W[Withdrawn by student]
  B --> W
```

The placement cell updates the status; the student is notified each time. A withdrawn application stays visible but cannot be moved by staff, and the API returns `409 APPLICATION_WITHDRAWN` if it is attempted.

> **Current build (13 December 2026).** Apply and withdraw exist in the API (`/api/v1/student/jobs/[id]/apply`, `/api/v1/student/applications/[id]/withdraw`) with server-side eligibility checks. No PDF copy of the resume is generated; the application stores only a resume key. The apply and applications screens still show design data.

## 6. College Flow

```mermaid
flowchart TD
  CD[College dashboard] --> ST[Students]
  CD --> AN[Analytics]
  CD --> VD[Videos]
  CD --> LB[Library admin]
  CD --> PL[Placements]
  ST --> ST1[Approve / reject / remove student]
  AN --> AN1[Filter by department, year, student]
  VD --> VD1[Upload video] --> VD2[Add subject and course] --> VD3[Publish]
  LB --> LB1[Add or edit book] --> LB2[Update stock] --> LB3[Issue / return]
  PL --> PL1[Open live placement board] --> PL2[Search, filter, or publish a drive]
  PL2 --> PL3[Close or reopen a drive]
  PL2 --> PL4[Open applicant drawer] --> PL5[Update status or mark placed]
  PL4 --> PL6[Export visible drives as CSV]
```

### College pages

| Page | Route | Role | Live data? |
|------|-------|------|------------|
| Dashboard | `/college` | All college staff | Live |
| Students | `/college/students` | Admin, faculty, placement | Live |
| Student detail | `/college/students/[id]` | Same | Live |
| Verifications | `/college/verifications` | Admin, faculty, placement | Live |
| Analytics | `/college/analytics` | Admin, faculty, placement | Live |
| Videos | `/college/videos` | Admin, faculty, placement | Live (records only) |
| Library | `/library` | Librarian, college admin | Live |
| Digital resources | `/library/resources` | Librarian, college admin | Live |
| Placements | `/college/placements` | All college staff; publish, close, and status actions are limited to placement officer and college admin | Live |
| Staff | `/college/staff` | College admin | Live |
| Meet | `/meet` | All staff | Live |

**Placement workspace.** `/college/placements` is one page rather than three routes. It shows the real board with open, closed, and all tabs, a search box, four summary cards, and an application funnel. "Publish a drive" opens a form in the page; an applicant list opens in a right-hand drawer; closing or reopening a drive and changing an application's status happen from the card or drawer. The Export button builds a CSV of the drives currently visible. Expired deadlines are labelled **Expired** and counted as closed. The design plan's separate `/college/placements/new` and `/college/placements/:id/applicants` pages were therefore not built; the same tasks happen in place. Full behaviour is in `docs/placements.md`.

## 7. Approval Flow (Platform Team, Internal)

```mermaid
flowchart LR
  N[New college] --> Q[Pending queue]
  Q --> RV[Team reviews details and documents]
  RV -->|Approve| OK[College active + College ID emailed]
  RV -->|Reject| NO[Rejected + reason emailed]
  RV -->|Need more info| MI[Info requested]
  MI --> RV
```

## 8. Library Stock Flow

```mermaid
flowchart LR
  A[Student borrows an in-stock title] --> B[available - 1 in a locked transaction]
  B --> C[Due in 14 days]
  C --> D[Student returns it in the browser]
  D --> E[available + 1, capped at total]
  C --> F[Desk sends a due reminder, once per loan per day]
  A2[Every copy is out] --> G[Student holds the title]
  G --> H[Desk marks it ready, fulfils or cancels]
  H -->|Fulfil| I[Issue row created and available - 1]
```

Rules enforced on the server:
- A student holds at most 4 books and 4 titles.
- A student with an overdue book cannot borrow another.
- A book already on loan to the same student cannot be borrowed again.
- A hold is only for a title with zero free copies; an in-stock title is borrowed directly.
- A book with copies on loan cannot be removed; the removal is a soft delete.

## 8A. College Library Update Flow

```mermaid
flowchart TD
  LD[College dashboard] --> LS[Library: /library staff view]
  LS --> A1[Add book] --> A2[Fill details and copies] --> A3[Save]
  LS --> E1[Search own books] --> E2[Edit details or copy count]
  LS --> HD1[Holds queue] --> HD2[Mark ready, fulfil or cancel] --> HD3[Student notified]
  LS --> RQ1[Purchase requests] --> RQ2[Approve or reject] --> RQ3[Student notified]
  LS --> IS1[Issue by Student ID] --> IS2[Available copies - 1]
  LS --> RT1[Return] --> RT2[Available copies + 1, capped at total]
  LS --> RM1[Send due and overdue reminders] --> RM2[One notice per loan per day]
  LS --> RS1[Digital resources] --> RS2[Add, edit, hide]
  A3 --> SV[Students see updated status]
  HD3 --> SV
  RT2 --> SV
```

**Not built (still on the plan):** stock change with a reason and a stock log, CSV import with preview, and report screens. The staff view shows overdue, due-soon, on-loan and hold counts in its summary cards.

| Page | Route | Who |
|------|-------|-----|
| Library home, inventory, holds and requests | `/library` | Librarian, college admin (staff view) |
| Add book | `/library` (in-page form) | Librarian, college admin |
| Edit book and copy count | `/library` (inline actions) | Librarian, college admin |
| Issue a book to a Student ID | `/library` (hold or issue action) | Librarian, college admin |
| Digital resources | `/library/resources` | Librarian, college admin |
| Student catalogue, borrow, return, holds, requests | `/library` | Student |
| Loan history | `/library/loans` | Student |
| CSV import | Not built | — |
| Reports | Not built (the desk shows overdue, due-soon and on-loan counts) | — |
| Stock history | Not built (no `book_stock_log` table) | — |

## 9. Error and Empty States

| Situation | What the user sees |
|-----------|--------------------|
| Not logged in | Redirect to login, then back to the page |
| Wrong role for a page | "You do not have access" page (403) |
| Account pending approval | Waiting page with status |
| No matched jobs | Tips to improve matches (take the daily test, complete the resume) |
| Job deadline passed | "Applications closed" label, Apply disabled |
| Already applied | "Applied" label with link to My applications |
| No search results | Friendly message and filter tips |
| Server error | Generic message with a reference ID (no technical details) |

## 2026-12-13 route delta

Student: `/profile`, `/notifications`, `/announcements`, `/learn/[id]` added; `/dashboard`, `/jobs`, `/jobs/[id]`, `/applications`, `/daily-test`, `/progress`, `/learn`, `/resume`, `/privacy` now load database data.

Staff: `/college/announcements`, `/library/reports` added.

Platform team: `/platform/login` → `/platform` (pending colleges, approve/reject, suspend/reactivate, audit log). Platform admins are redirected out of the student/college shell.

## 2026-12-13 job routes

Student: `/jobs` (search + filters), `/jobs/[id]`, `/jobs/saved`, `/jobs/alerts`, `/jobs/preferences`, `/companies/[id]`, `/applications` (status filters and stage tracker).

Staff: drive creation links a `Company` row by employer name. No new staff screens.

## 2026-12-13 career flows

```mermaid
flowchart TD
  C[/career dashboard/] --> R[/career/roles]
  R --> D[/career/roles/:slug/]
  D -->|Set as target| P[/career/profile]
  D -->|Build my roadmap| M[/career/roadmap]
  M -->|Milestone with evidence| M
  M -->|Regenerate| M2[New version, old plan archived]
  C --> S[/career/skills/]
  C --> I[/career/insights/]
  C --> J[/jobs]
```

| Page | Route | Who |
|------|-------|-----|
| Career dashboard | `/career` | Student |
| Role catalogue and detail | `/career/roles`, `/career/roles/[slug]` | Student |
| Roadmap and milestones | `/career/roadmap` | Student |
| Skill evidence and gaps | `/career/skills` | Student |
| Present demand and outlook | `/career/insights` | Student |
| Targets, interests and goal | `/career/profile` | Student |
| Employer verification | `/college/placements` (panel) | Placement and college admin |

State notes:

- A student with no target role sees a prompt instead of readiness numbers.
- A role with no open posting shows a zero count and says it is not a market statement.
- A role with no cited evidence shows "Insufficient current data".
- External feed roles show "Open employer application" and are never marked as applied inside UniBridge.
- Completing a milestone without a note is rejected with a field message.
- A plan with no milestones (empty profile) is refused with advice to add resume skills first.
