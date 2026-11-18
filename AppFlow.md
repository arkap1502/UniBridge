# Application Flow: UniBridge

| | |
|---|---|
| Version | 0.1 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Techspec.md, UniBridge_Schema.md |

This document shows how each person moves through the website: what they see, what they can do, and what happens next.

---

## 1. Big Picture

```mermaid
flowchart TD
  A[Landing page] --> B{Choose role}
  B --> S[Student]
  B --> C[College]
  B --> P[Company]
  S --> S1[Register + verify email]
  S1 --> S2[College approves student]
  S2 --> S3[Student dashboard]
  C --> C1[Register + verify email]
  C1 --> C2[Platform admin approves]
  C2 --> C3[College dashboard]
  P --> P1[Register + verify email]
  P1 --> P2[Platform admin approves]
  P2 --> P3[Company dashboard]
  S3 <--> C3
  C3 <--> P3
  P3 <--> S3
```

## 2. Registration and Login (all roles)

```mermaid
flowchart TD
  R[Open Register page] --> RR[Pick role: Student / College / Company]
  RR --> F[Fill role-specific form]
  F --> V[Server validates input]
  V -->|invalid| F
  V --> E[Send verification email]
  E --> L[Click link in email]
  L --> AP{Needs approval?}
  AP -->|Student| SC[Waiting for college approval]
  AP -->|College or Company| PA[Waiting for platform admin approval]
  AP -->|Approved| LG[Login]
  SC --> LG
  PA --> LG
  LG --> M{MFA required?}
  M -->|Yes| T[Enter 6-digit code]
  M -->|No| D[Role dashboard]
  T --> D
```

**Rules**
- Login errors never say whether the email or password was wrong.
- After too many failed attempts the account is slowed down and the owner is emailed.
- Forgot password: email link, valid 30 minutes, one use.

### Login page

```mermaid
flowchart TD
  L[Login page] --> R{Select role}
  R -->|Student| S[College ID + Student ID + Password]
  R -->|College staff| C[College ID + Staff ID + Password]
  R -->|Company recruiter| P[Company ID + Recruiter ID + Password]
  R -->|Platform admin| A[Email + Password]
  S --> V[Server checks organisation, member ID, password, account status]
  C --> V
  P --> V
  A --> V
  V -->|Any part wrong| E[Same generic error]
  V -->|Correct| M{MFA required?}
  M -->|Yes| T[Enter 6-digit code] --> D[Role dashboard]
  M -->|No| D
```

| Role tab | Field 1 | Field 2 | Field 3 |
|----------|---------|---------|---------|
| Student | College ID (`COL-...`) | Student ID | Password |
| College staff | College ID (`COL-...`) | Staff ID | Password |
| Company | Company ID (`CMP-...`) | Recruiter ID | Password |
| Platform admin | Email | Password | Code |

The College ID or Company ID field can show the organisation's name after the user types the code, so they can confirm it is the right one. Links on the page: Forgot password, Forgot my ID (sent to the registered email), Register.

## 3. Student Flow

```mermaid
flowchart TD
  SD[Student dashboard] --> RB[Resume builder]
  SD --> DT[Daily test]
  SD --> PR[Progress]
  SD --> LV[Learn: videos and notes]
  SD --> LB[Library]
  SD --> JB[Jobs and internships]
  SD --> NT[Notifications]
  RB --> RB1[Fill sections] --> RB2[Preview] --> RB3[Download PDF]
  RB2 --> RB4[Set visibility: private or visible to companies]
  DT --> DT1[Pick domain first time] --> DT2[Answer questions] --> DT3[See score and explanations] --> PR
  LV --> LV1[Choose course] --> LV2[Watch video] --> LV3[Progress saved]
  LB --> LB1[Search or filter] --> LB2[See In stock / Out of stock]
  JB --> JB1[Browse and filter] --> JB2[Apply] --> JB3[Track status]
  NT --> VR[Verification request: approve or reject]
```

### Student pages

| Page | Route | Purpose |
|------|-------|---------|
| Dashboard | `/student` | Summary, streak, new jobs, notices |
| Profile | `/student/profile` | Personal and college details |
| Resume | `/student/resume` | Build, preview, download, visibility |
| Daily test | `/student/test` | Today's questions |
| Progress | `/student/progress` | Scores, topics, history |
| Learn | `/student/learn` | Courses and videos |
| Library | `/student/library` | Book search and stock |
| Jobs | `/student/jobs` | Openings and applications |
| Privacy | `/student/privacy` | Visibility and background-check requests |

## 4. College Flow

```mermaid
flowchart TD
  CD[College dashboard] --> ST[Students]
  CD --> AN[Analytics]
  CD --> VD[Videos]
  CD --> LB[Library admin]
  CD --> PL[Placements]
  CD --> VQ[Verification requests]
  ST --> ST1[Approve / reject / remove student]
  AN --> AN1[Filter by department, year, student]
  VD --> VD1[Upload video] --> VD2[Add subject and course] --> VD3[Publish]
  LB --> LB1[Add or edit book] --> LB2[Update stock] --> LB3[Issue / return]
  PL --> PL1[Post job or internship] --> PL2[See applicants] --> PL3[Mark placed]
  VQ --> VQ1[Open request] --> VQ2{Student consented?}
  VQ2 -->|Yes| VQ3[Confirm details and send reply]
  VQ2 -->|No| VQ4[Request closed]
```

### College pages

| Page | Route | Role |
|------|-------|------|
| Dashboard | `/college` | All college staff |
| Students | `/college/students` | College admin |
| Analytics | `/college/analytics` | Admin, faculty, placement |
| Videos | `/college/videos` | Faculty |
| Library | `/college/library` | Librarian, college admin |
| Placements | `/college/placements` | Placement officer |
| Verifications | `/college/verifications` | Placement officer |
| Staff | `/college/staff` | College admin |

## 5. Company Flow

```mermaid
flowchart TD
  PD[Company dashboard] --> RS[Resume search]
  PD --> OP[Openings]
  PD --> SL[Shortlist]
  PD --> BV[Background checks]
  RS --> RS1[Filter by domain, skills, college, year, score] --> RS2[View resume] --> SL
  OP --> OP1[Post job or internship] --> OP2[Review applicants] --> SL
  SL --> BV1[Request background check]
  BV --> BV2[Wait for student consent and college reply] --> BV3[View verified details]
```

### Company pages

| Page | Route |
|------|-------|
| Dashboard | `/company` |
| Profile | `/company/profile` |
| Resume search | `/company/resumes` |
| Openings | `/company/openings` |
| Applicants | `/company/openings/:id/applicants` |
| Shortlist | `/company/shortlist` |
| Background checks | `/company/verifications` |

## 6. Background-Check Flow

```mermaid
sequenceDiagram
  participant C as Company
  participant P as Platform
  participant S as Student
  participant L as College
  C->>P: Request check (student, details wanted)
  P->>S: Notification: approve or reject?
  S->>P: Consent (or reject)
  alt Student approves
    P->>L: Request appears in placement officer's queue
    L->>P: Confirms details and sends reply
    P->>C: Verified details shown
  else Student rejects
    P->>C: Request closed (no details shared)
  end
  Note over P: Every step is written to the audit log
```

**Statuses:** `REQUESTED` → `STUDENT_APPROVED` / `STUDENT_REJECTED` → `COLLEGE_RESPONDED` → `CLOSED` (or `EXPIRED`).

## 7. Approval Flow (Platform Admin)

```mermaid
flowchart LR
  N[New college or company] --> Q[Pending queue]
  Q --> RV[Admin reviews details and documents]
  RV -->|Approve| OK[Account active + email sent]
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

## 9. Opportunity and Application Flow

```mermaid
flowchart LR
  A[Company or placement officer posts opening] --> B[Visible to eligible students]
  B --> C[Student applies]
  C --> D[Applied] --> E[Shortlisted] --> F[Interview] --> G[Offered] --> H[Joined]
  D --> X[Rejected]
  E --> X
  F --> X
```

## 10. Error and Empty States

| Situation | What the user sees |
|-----------|--------------------|
| Not logged in | Redirect to login, then back to the page |
| Wrong role for a page | "You do not have access" page (403) |
| Account pending approval | Waiting page with status |
| Resume private | Company sees "Not available" |
| No search results | Friendly message and filter tips |
| Server error | Generic message with a reference ID (no technical details) |
