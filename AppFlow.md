# Application Flow: UniBridge

| | |
|---|---|
| Version | 0.2 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Techspec.md, UniBridge_Schema.md |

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

| Page | Route | Purpose |
|------|-------|---------|
| Dashboard | `/student` | Summary, streak, matched jobs, notices |
| Profile | `/student/profile` | Personal and college details, job preferences |
| Resume | `/student/resume` | Build, preview, download |
| Daily test | `/student/test` | Today's questions |
| Progress | `/student/progress` | Scores, topics, history |
| Learn | `/student/learn` | Courses and videos |
| Library | `/student/library` | Book search and stock |
| Jobs for you | `/student/jobs` | Ranked jobs, search, filters |
| Job details | `/student/jobs/:id` | Description, "Why you match", apply |
| My applications | `/student/applications` | Status of every application |
| Privacy | `/student/privacy` | What data is used for matching and who can see it |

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

| Page | Route | Role |
|------|-------|------|
| Dashboard | `/college` | All college staff |
| Students | `/college/students` | College admin |
| Analytics | `/college/analytics` | Admin, faculty, placement |
| Videos | `/college/videos` | Faculty |
| Library | `/college/library` | Librarian, college admin |
| Placements | `/college/placements` | All college staff; publish, close, and status actions are limited to placement officer and college admin |
| Drive form and applicants | Same page (in-page form and drawer) | Placement officer, college admin |
| Staff | `/college/staff` | College admin |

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
  A[Librarian adds book with copies] --> B[available = total]
  B --> C{Issue book}
  C -->|available > 0| D[available - 1]
  C -->|available = 0| E[Show Out of stock]
  D --> F[Student returns book] --> G[available + 1]
```

## 8A. College Library Update Flow

```mermaid
flowchart TD
  LD[College dashboard] --> LS[Library section]
  LS --> A1[Add book] --> A2[Fill details and copies] --> A3[Save]
  LS --> E1[Search own books] --> E2[Edit details or hide book]
  LS --> ST1[Update stock] --> ST2[Add copies or reduce with reason] --> ST3[Saved + stock log entry]
  LS --> IM1[Import CSV] --> IM2[Preview: valid rows and errors] --> IM3[Confirm] --> IM4[Valid rows saved]
  LS --> IS1[Issue book] --> IS2[Enter Student ID + due date] --> IS3[Available copies - 1]
  LS --> RT1[Return book] --> RT2[Available copies + 1]
  LS --> RP[Reports: out of stock, low stock, overdue, most issued]
  A3 --> SV[Students see updated status]
  ST3 --> SV
  IM4 --> SV
```

| Page | Route | Who |
|------|-------|-----|
| Library home and search | `/college/library` | Librarian, college admin |
| Add book | `/college/library/books/new` | Librarian, college admin |
| Edit book and stock | `/college/library/books/:id` | Librarian, college admin |
| CSV import | `/college/library/import` | Librarian, college admin |
| Issue and return | `/college/library/issues` | Librarian |
| Reports | `/college/library/reports` | Librarian, college admin |
| Stock history | `/college/library/history` | Librarian, college admin |

CSV columns: `title, author, isbn, publisher, edition, language, category, shelf_location, copies`. A sample file can be downloaded from the import page.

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
