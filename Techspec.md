# Technical Specification: UniBridge

| | |
|---|---|
| Version | 0.3 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Schema.md, UniBridge_AppFlow.md, UniBridge_security.md, UniBridge_Rules.md |

> The stack below is a recommended default. Swapping a piece (for example Express for Flask or Django) is fine as long as the rules in `UniBridge_security.md` and `UniBridge_Rules.md` are still met.

> **Current build (13 December 2026).** The repository is a single Next.js 15 app using the App Router. Server code and the versioned API live in `src/app/api/v1/**/route.ts` and `src/lib/**`, not in a separate Express service or the `apps/*` monorepo layout drawn below. That layout remains the long-term target if the API is split out; the security and validation rules are unchanged. The placement endpoints are documented in `docs/placements.md`.
>
> **Live screens:** `/college` (`/college/students`, `/college/students/[id]`, `/college/verifications`, `/college/analytics`, `/college/videos`, `/college/placements`, `/college/staff`), `/library` and `/library/resources`, `/meet` and `/meet/[code]`.
>
> **Screens that still show design data:** `/dashboard`, `/resume`, `/daily-test`, `/progress`, `/learn`, `/jobs`, `/jobs/[id]` and `/applications`. The privacy switches on `/privacy` are display only. The APIs behind these screens exist and are listed in section 5.

---

## 1. Architecture Overview

```mermaid
flowchart LR
  U[Browser] --> CDN[CDN + WAF]
  CDN --> FE[Next.js frontend]
  CDN --> API[REST API - Node.js / Express]
  API --> DB[(PostgreSQL)]
  API --> R[(Redis: sessions, rate limits, queue)]
  API --> S3[(Object storage: videos, files)]
  API --> MAIL[Email service]
  W[Background worker] --> DB
  W --> R
  W --> S3
  W --> MAIL
```

- **Frontend** renders pages and calls the API. It holds no secrets.
- **API** is the only component that talks to the database. It enforces login, roles, and validation.
- **Worker** handles slow jobs: sending emails, generating reports, scanning uploads.
- **Object storage** keeps videos and uploaded files in a private bucket. Files are served only through short-lived signed URLs.

## 2. Technology Stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Frontend | Next.js (React), TypeScript, Tailwind CSS | Server-side rendering for public pages |
| Backend | Node.js, Express, TypeScript | REST API, versioned under `/api/v1` |
| Validation | Zod | Every request body, query, and param is validated |
| ORM | Prisma | Parameterised queries by default |
| Database | PostgreSQL 17 | Sessions, rate limits, all data. Full-text search planned |
| Cache / queue | Redis (planned) | Not in use. Sessions and rate limits are PostgreSQL tables; no job queue yet |
| Password hashing | Argon2id | |
| File storage | S3-compatible bucket (AWS S3 / Cloudflare R2) | Private bucket, signed URLs |
| Video delivery | Signed URLs; optional managed video service (Mux / Cloudinary) for transcoding | |
| Email | Resend API or any SMTP server; console in development | `src/lib/mailer.ts` |
| PDF generation | `pdf-lib` or `pdfkit` | Not built yet. No headless browser, to avoid SSRF risk |
| Video calls | WebRTC (browser), TURN planned | Signalling through PostgreSQL polling; no media server |
| Hosting | Frontend on Vercel; API and worker on Render, Railway, or AWS | |
| Edge | Cloudflare (DNS, CDN, WAF, DDoS protection) | |
| CI/CD | GitHub Actions | Lint, test, audit, deploy |
| Monitoring | Sentry (errors), uptime monitor, structured logs | |

## 3. Code Layout

```
unibridge/
  apps/
    web/            # Next.js frontend
    api/            # Express API
      src/
        modules/    # auth, students, colleges, resumes, tests, videos, library,
                    # jobs, matching, applications, placement, notifications, backoffice
        middleware/ # auth, rbac, validate, rateLimit, errorHandler
        lib/        # prisma, redis, storage, mailer, logger
        jobs/       # background jobs
    worker/         # queue consumers
  packages/
    shared/         # shared types and Zod schemas
  prisma/           # schema.prisma, migrations, seed
  docs/             # PRD, Techspec, AppFlow, Schema, plan, tracker, rules, security
  .github/workflows/
```

Each module in `modules/` has: `routes.ts`, `controller.ts`, `service.ts`, `schemas.ts`, and tests.

## 4. Authentication and Authorization

- **Sessions:** opaque random session ID stored in Redis; the browser holds only a cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` prefix). Idle timeout 30 minutes, absolute timeout 12 hours (shorter for back-office accounts).
- **Login identifiers:** the login form sends `role` (`STUDENT` or `COLLEGE_STAFF`), `organisationCode` (the College ID, like `COL-7K2M9X`), `memberId` (Student ID or Staff ID), and `password`. The server finds the college by its code, then the user by `(college, memberId)`, then checks the password. Back-office users sign in with email, password, and a second-step code on a separate internal page. If any part is wrong, the answer is the same generic error. IDs are not secrets and never replace the password or MFA.
- **Passwords:** Argon2id; minimum 10 characters; checked against common and breached lists.
- **MFA:** TOTP for college and back-office accounts; offered to students.
- **Email tokens:** 32 random bytes, stored hashed, single-use, expire in 30 minutes.
- **RBAC:** roles are `STUDENT`, `COLLEGE_ADMIN`, `FACULTY`, `PLACEMENT`, `LIBRARIAN`, and the internal `PLATFORM_ADMIN` (platform team). A middleware checks the role, and the service layer checks ownership (for example, a faculty member can only see students of their own college).
- **Approval states:** colleges start as `PENDING` and cannot use the platform until the platform team approves them; students stay unapproved until their college confirms them.

> **Current build (13 December 2026).** Sessions are opaque tokens stored hashed in PostgreSQL (`sessions`), not Redis. Password hashing uses Argon2id; CSRF uses a double-submit token plus an origin check. Every `/api/v1/college/*` route passes through `requireCollegeSession` with a role list and a per-staff rate limit; `/api/v1/meetings/*` uses `requireMeetingSession`; `/api/v1/student/*` uses the student guard. Role lists: `PLACEMENT_ROLES` (`COLLEGE_ADMIN`, `PLACEMENT`), `LIBRARY_ROLES` (`COLLEGE_ADMIN`, `LIBRARIAN`), `ACADEMIC_ROLES` (`COLLEGE_ADMIN`, `FACULTY`, `PLACEMENT`), `ADMIN_ROLES` (`COLLEGE_ADMIN`). MFA is not built, so every account uses a password only. The Redis-backed session store and shared queue are still planned.

## 5. API Design

- REST over HTTPS, JSON, base path `/api/v1`.
- Standard error shape: `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [...] } }`.
- Pagination on every list: `?page=1&limit=20` (max limit 100).
- State-changing requests need a CSRF token header (`X-CSRF-Token`).
- Rate limits per route group (see `UniBridge_security.md`).

### Main Endpoints

| Module | Method and path | Who | Purpose |
|--------|----------------|-----|---------|
| Auth | `POST /auth/register/student` | Public | Register student |
| Auth | `POST /auth/register/college` | Public | Register college (pending approval) |
| Auth | `POST /auth/verify-email` | Public | Verify email token |
| Auth | `POST /auth/login` | Public | Body: role, organisationCode (College ID), memberId (Student ID or Staff ID), password |
| Auth | `POST /auth/logout` | Any | End session |
| Auth | `GET /auth/organisations/lookup?code=` | Public | Optional: shows the organisation name for a code so the user can confirm it; rate limited and returns the same shape for unknown codes |
| Auth | `POST /auth/password/forgot`, `POST /auth/password/reset` | Public | Reset flow |
| Auth | `POST /auth/mfa/setup`, `POST /auth/mfa/verify` | Logged in | TOTP |
| Student | `GET/PATCH /students/me` | Student | Own profile |
| Resume | `GET/PUT /resumes/me` | Student | Resume data |
| Resume | `GET /resumes/me/pdf` | Student | Download PDF |
| Tests | `GET /tests/today` | Student | Today's questions |
| Tests | `POST /tests/:id/submit` | Student | Submit answers |
| Tests | `GET /progress/me` | Student | Scores, streak, weak topics |
| Courses | `GET /courses`, `GET /videos/:id/stream-url` | Student | Learn from college videos |
| Courses | `POST /videos/upload-url`, `POST /videos` | Faculty | Upload and register video |
| Library | `GET /library/books?query=&category=&available=` | Student, college | Search books |
| Library | `POST /library/books` | Librarian, college admin | Add a book |
| Library | `PATCH /library/books/:id`, `DELETE /library/books/:id` | Librarian, college admin | Edit, or hide (soft delete) |
| Library | `POST /library/books/:id/stock` | Librarian, college admin | Add or reduce copies with a reason |
| Library | `POST /library/books/import/preview`, `POST /library/books/import/commit` | Librarian, college admin | CSV import in two steps |
| Library | `POST /library/issues`, `POST /library/issues/:id/return` | Librarian | Issue by Student ID, mark returned |
| Library | `GET /library/reports/:type` | Librarian, college admin | out-of-stock, low-stock, overdue, most-issued |
| Library | `GET /library/stock-log` | Librarian, college admin | History of stock changes |
| College | `POST /college/student-ids/import` | College admin | Upload valid Student ID list (CSV) |
| Profile | `GET/PATCH /students/me/preferences` | Student | Job preferences (location, work mode) |
| Jobs | `GET /jobs/recommended` | Student | "Jobs for you": pre-computed, sorted by match |
| Jobs | `GET /jobs?query=&domain=&type=&location=&mode=&deadline=&minMatch=&sort=` | Student | Search and filter |
| Jobs | `GET /jobs/:id` | Student | Details with "Why you match" |
| Jobs | `POST /jobs/:id/save`, `DELETE /jobs/:id/save` | Student | Save or unsave |
| Applications | `POST /jobs/:id/apply` | Student | Apply with resume and note |
| Applications | `GET /applications/me` | Student | My applications |
| Applications | `POST /applications/:id/withdraw` | Student | Withdraw |
| Placement | `GET /college/placements?q=&status=` | Any college staff | Board: drives, counts, and application funnel |
| Placement | `POST /college/placements` | Placement officer, college admin | Publish a job or internship |
| Placement | `PATCH /college/placements/:id` | Placement officer, college admin | Edit a drive, or close and reopen it |
| Placement | `GET /college/placements/:id/applicants` | Any college staff | Applicants with score and match % |
| Placement | `PATCH /college/applications/:id` | Placement officer, college admin | Update status or mark placed; student is notified |
| Back-office | `GET /backoffice/colleges/pending`, `POST /backoffice/colleges/:id/approve` | Platform team | Approve colleges (internal) |
| College | `GET /college/students`, `GET/PATCH /college/students/:id` | Academic roles | Roster, or approve one student |
| College | `GET /college/verifications`, `PATCH /college/verifications/:id` | Academic roles | Verification queue and decision |
| College | `GET /college/analytics` | College | Progress reports |
| College | `GET /college/overview` | College | Placements, students and library counts |
| Staff | `GET /college/staff`, `POST /college/staff`, `PATCH /college/staff/:id` | College admin | Staff list and invites |
| Videos | `GET/POST /college/videos`, `PATCH/DELETE /college/videos/:id` | Academic roles | Course video records |
| Student | `GET /student/profile`, `PATCH /student/profile` | Student | Own profile and job preferences |
| Student | `GET/PUT /student/resume` | Student | Resume data |
| Student | `GET /student/daily-test`, `POST /student/daily-test`, `GET /student/daily-test/history` | Student | Today's test, submit, history |
| Student | `GET /student/progress` | Student | Scores, streak, topics |
| Student | `GET /student/courses`, `GET /student/courses/:id` | Student | Courses of the student's college |
| Student | `PATCH /student/videos/:id/progress` | Student | Save watch position |
| Student | `GET /student/jobs`, `GET /student/jobs/:id`, `POST /student/jobs/:id/save`, `POST /student/jobs/:id/apply` | Student | Ranked jobs, save, apply |
| Student | `GET /student/applications`, `POST /student/applications/:id/withdraw` | Student | My applications, withdraw |
| Student | `GET /student/books`, `POST /student/books/:id/borrow`, `POST /student/books/:id/return`, `POST /student/books/:id/reserve` | Student | Catalogue, borrow, return, hold |
| Student | `GET/POST /student/library/requests` | Student | Purchase requests |
| Student | `GET /student/library/loans`, `DELETE /student/library/reservations/:id` | Student | Loan history, cancel a hold |
| Student | `GET /student/resources` | Student | Digital resources |
| Student | `GET /student/notifications` | Student | In-app notices |
| Student | `GET /student/privacy`, `PATCH /student/privacy`, `DELETE /student/privacy/sessions/:id` | Student | Sharing choices and active sessions |
| Library | `GET/POST /college/library/books`, `GET/PATCH/DELETE /college/library/books/:id` | Librarian, college admin | Catalogue and stock |
| Library | `POST /college/library/books/:id/issue`, `POST /college/library/issues/:id/return` | Librarian, college admin | Issue by Student ID, return |
| Library | `GET /college/library/reservations`, `PATCH /college/library/reservations/:id` | Librarian, college admin | Holds queue, mark ready, fulfil or cancel |
| Library | `GET /college/library/requests`, `PATCH /college/library/requests/:id` | Librarian, college admin | Purchase requests, approve or reject |
| Library | `GET/POST /college/library/resources`, `PATCH/DELETE /college/library/resources/:id` | Librarian, college admin | Digital resources |
| Library | `POST /college/library/reminders` | Librarian, college admin | Send due and overdue reminders |
| Meetings | `GET/POST /meetings`, `GET /meetings/[code]` | Signed-in user at an approved college | Room list, create, room metadata |
| Meetings | `POST /meetings/[code]/join`, `POST /meetings/[code]/leave`, `POST /meetings/[code]/end` | Same | Join, leave, end |
| Meetings | `GET /meetings/[code]/session`, `GET/POST /meetings/[code]/signals` | Same | Presence poll and WebRTC signals |
| Notifications | `GET /student/notifications` | Student | In-app notices |

> **Endpoint reality check (13 December 2026).** The table starts as the original plan and ends with the paths that exist in `src/app/api/v1`. The real paths are grouped by the caller (`/student/*`, `/college/*`, `/meetings/*`, `/auth/*`), not by resource. Where a plan row has no matching row in the current block, the endpoint does not exist. Missing: `/resumes/me/pdf`, `/tests/*`, `/backoffice/*`, `/college/student-ids/import`, any notification route outside `/student/*`, any library CSV import route and any library report route.

> **Implemented route grouping (1 December 2026).** The first build versioned everything under `/api/v1`, so the placement endpoints live under `/college/*` rather than the `/placement/*` grouping in the original plan. College ownership always comes from the staff session, not from the URL. See `docs/placements.md` for the request and response shapes.

## 6. Key Technical Designs

### 6.1 Smart Job Matching
- Jobs are posted by the college placement cell with domain, required skills, minimum score, graduation year, location, work mode, and deadline.
- The plan is for a worker to compute a **match score (0 to 100)** for each eligible student and job and store it with the reasons in `job_recommendations`, so the "Jobs for you" page opens fast. **Current build:** `scoreOpportunity` in `src/lib/student/jobs.ts` computes the score when the list is read (up to 60 drives), and no score is stored. The reasons are returned with each job. This is fast enough for now; the worker and table are still the target because `job_recommendations` does not exist.
- **Components:** domain fit 30%; skills fit 25% (resume skills against required skills); performance 20% (average of the last 30 days of daily test scores against the job's minimum score); progress 15% (streak, tests per week, course completion); eligibility and preferences 10% (graduation year, location, work mode).
- **Not eligible:** wrong graduation year, closed job, or passed deadline. A job that needs a higher score is shown as "Not eligible yet" with the gap and the student's weak topic.
- **Recompute when:** a daily test is submitted, the resume or preferences change, a job is created or edited, and nightly. Triggers go through the Redis queue and are de-duplicated per student.
- **Fairness:** only learning and profile data goes into the engine. Gender, religion, caste, disability, and other personal traits are never read; a unit test checks the list of inputs.
- **"Why you match":** the stored reasons, showing points per component, matched skills, and the weak topic.
- **Search:** PostgreSQL full-text search on title and description, with filters for domain, type, location, work mode, and deadline. Results are ordered by match score unless the student picks another sort.

### 6.2 Video Upload and Streaming

> **Current build (13 December 2026).** Only the record step exists. `POST /api/v1/college/videos` creates the course if needed and stores a generated storage key; there is no pre-signed upload, no scanner and no streaming URL. A video is watchable only when its stored key is already a public `https` URL. The steps below are the target.

1. Faculty asks for an upload URL; the API checks role and college, then returns a pre-signed URL limited to one file, allowed type (`video/mp4`, `video/webm`), and a maximum size.
2. The browser uploads straight to the private bucket.
3. The API records the video; the worker checks the file and (optionally) transcodes it.
4. Students receive a short-lived signed URL to watch. Only students of that college can request it.

### 6.3 Daily Tests
- Question bank per domain and topic, with difficulty.
- Each day a student gets a fixed set (for example 10 questions), chosen so recently seen questions are avoided.
- Answers are scored on the server; correct answers are never sent to the browser before submission.
- Progress is stored per attempt and per topic, which feeds the dashboard and the college analytics.

### 6.4 Library
- Books have total copies and available copies. Issue and return change `available_copies` inside a database transaction with `SELECT ... FOR UPDATE`, so the count never goes below zero.
- **Current build:** students borrow and return from `/library` (4-book limit, 14-day loan, borrowing blocked while a book is overdue), hold a title when all copies are out, ask the library to buy a title, and see their loan history at `/library/loans`. Library staff use the same page for inventory, the holds queue, purchase requests, adding a title and sending due reminders. `src/lib/college/library-desk.ts` and `src/lib/student/library.ts` hold the rules.
- **Not built:** the stock change log (`book_stock_log`), a change-copies-with-reason step, CSV import, and the report screens. Copy count is changed by editing the book; available copies move with the total.
- Status shown to students: `IN_STOCK` when available copies > 0, otherwise `OUT_OF_STOCK`.
- **College update screen (target):** the Library section lets the librarian add, edit, hide, adjust stock, import, issue, and return. Every change writes a row to `book_stock_log` (who, when, how many, reason) in the same transaction. **In the current build** the librarian can add, edit, hide, change the copy count, issue by Student ID and send reminders; there is no stock log and no import.
- **CSV import (two steps):** (1) *preview*: the file is parsed on the server (CSV only, maximum 2 MB and 2,000 rows), every row is validated, and the user sees which rows are valid and which have errors; nothing is saved. (2) *commit*: only valid rows are saved, in one transaction. Cells starting with `=`, `+`, `-`, or `@` are neutralised so they cannot run as spreadsheet formulas when exported later.
- **Stock adjustments** cannot make `available_copies` negative or greater than `total_copies`; lost or damaged copies reduce `total_copies` and are recorded with a reason.
- **Issue by Student ID:** the librarian types the Student ID; the API looks it up **inside the librarian's own college only**.

### 6.5 Applying and Tracking
1. The student opens a job; the API checks eligibility (graduation year, deadline, job open, same college).
2. The student picks a resume and an optional note; the API creates the application in one transaction (one per student and job).
3. A worker saves a PDF copy of the resume with the application, so later edits do not change what was sent.
4. The placement officer sees applicants with resume, score, and match percentage.
5. The placement officer updates the status (Shortlisted, Interview, Offered, Joined, Rejected); the student is notified. The student can withdraw before an offer.
6. Every apply, withdraw, and status change is written to the audit log.

**Current implementation (13 December 2026).** Apply and withdraw exist in `src/lib/student/jobs.ts`: the student's college is checked, the drive must be open and unexpired, the match must be eligible, a resume must exist, and a database unique key stops a second application. A failed duplicate returns 409 `ALREADY_APPLIED`. A rate limit allows 10 applies per student per hour. No PDF is generated and the stored key is a placeholder.

The placement side of this flow is live. `/college/placements` renders a server-side board from `getPlacementBoard`, which reads `Opportunity` and `Application` rows for the signed-in staff member's college. The board supports `q` search over title, employer, and domain, plus `OPEN` and `CLOSED` filters where a drive counts as open only while `isOpen` is true and its `applyBy` date has not passed. Publishing, closing, reopening, and status changes call the `/api/v1/college/*` endpoints listed above; every write requires a CSRF token and one of the `PLACEMENT` or `COLLEGE_ADMIN` roles. Marking a student placed sets the application to `JOINED`, writes an in-app notification, and records `college.application.status_changed` in the audit log. A withdrawn application cannot be moved by staff (409 `APPLICATION_WITHDRAWN`). The student-facing job list, apply flow, and match engine are separate work that the placement screens will read from.

### 6.6 Meetings (current build)

```
Browser A ──poll signals──▶ PostgreSQL (meeting_signals) ◀──post offer/answer/ICE── Browser B
   │                                                                                 │
   └──────────────────── WebRTC media, peer to peer, never through the server ───────┘
```

- `POST /api/v1/meetings` creates a room with a readable code (`abc-defg-hij`) inside the caller's college.
- `POST /meetings/[code]/join` adds or wakes the participant, refuses at 20 present people, and marks the room live.
- `GET /meetings/[code]/session` is the heartbeat and presence poll; a participant counts as present for 25 seconds after the last poll.
- `GET /meetings/[code]/signals?since=` returns offers, answers and ICE candidates addressed to the caller. `POST` queues one for another participant in the same room.
- Rows older than two minutes are deleted at random on a poll. A room has no recording.
- The host or any staff member can end the room; every later poll returns 409 `MEETING_ENDED`.
- Media never touches the server. No TURN relay is configured, so strict networks can fail to connect.

### 6.7 Notifications
- Events (application update, verification, library due date, daily test, meeting) create a notification row. In-app only for now.
- Email is sent only for verification, password reset, the account-exists notice and staff invites. There is no retry queue.
- Planned: queue an email for every notification event, with retries in the worker.

## 7. Configuration and Secrets

Environment variables (never committed). These are the ones the app reads today (`src/lib/env.ts`): `DATABASE_URL`, `SESSION_SECRET` (at least 32 characters; production fails closed without it), `APP_URL`, `MAIL_TRANSPORT` (`console`, `resend` or `smtp`), `MAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `DEV_LINK_PREVIEW`, `DEV_AUTH_BYPASS` (the last two are development only).

Planned but not read yet: `REDIS_URL`, `CSRF_SECRET`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `API_URL`, `SENTRY_DSN`.
Use the hosting provider's secret manager. Provide a `.env.example` with fake values only.

## 8. Testing Strategy

| Type | Tool | What |
|------|------|------|
| Unit | Vitest / Jest | Services, validators, scoring logic |
| API / integration | Supertest + test database | Every endpoint, including role and ownership checks |
| End-to-end | Playwright | Main flows for each role |
| Security | ESLint security rules, Semgrep, `npm audit`, OWASP ZAP | See UniBridge_security.md |
| Load | k6 | Login, search, and video URL endpoints |

Access-control tests are required: for each endpoint, a test proves that other roles and other colleges' users get `403` or `404`.

## 9. Deployment

- Environments: `local`, `staging`, `production`.
- GitHub Actions: install, lint, type-check, test, dependency audit, build, deploy.
- Database migrations run automatically on deploy with Prisma Migrate, after a backup.
- Daily database backups with 30-day retention; restore tested monthly.
- Rollback: redeploy the previous build; migrations are written to be backward-compatible.

## 10. Performance Targets

| Item | Target |
|------|--------|
| Page load (3G fast) | under 3 s |
| API p95 | under 500 ms |
| Jobs for you p95 | under 500 ms (scores are pre-computed) |
| Daily test submit | under 300 ms |
| Concurrent users (launch) | 1,000 |

## 11. Observability

- Structured JSON logs with request ID, user ID, and role. No passwords, tokens, or full resume content in logs.
- Alerts on error spikes, many failed logins, and unusual download volume.

## 2026-12-13 endpoint delta

New routes:

- `GET /api/v1/student/resume/pdf` — server-rendered PDF via `pdf-lib`.
- `GET /api/v1/student/applications/[id]/pdf` — frozen application PDF (owner only).
- `GET /api/v1/college/applications/[id]/pdf` — same file, placement roles, college-scoped.
- `POST /api/v1/platform/auth/login`, `GET /api/v1/platform/colleges`, `POST /api/v1/platform/colleges/[id]`, `GET /api/v1/platform/audit`.
- `POST /api/v1/college/library/books/[id]/stock`, `POST /api/v1/college/library/import`, `GET /api/v1/college/library/reports`.
- `GET/POST /api/v1/college/announcements`, `PATCH/DELETE /api/v1/college/announcements/[id]`.

New pages: `/profile`, `/notifications`, `/announcements`, `/learn/[id]`, `/library/reports`, `/platform`, `/platform/login`, `/college/announcements`.

## 2026-12-13 job discovery delta

- `GET /api/v1/student/jobs` now accepts q, type, employmentType, experienceLevel, workMode, location, company, industry, domain, minMatch, postedWithin, deadline, verified, sort and page, and returns `{ jobs, pagination, facets }`.
- New: `POST /api/v1/student/jobs/[id]/report`, `GET /api/v1/student/companies/[id]`.
- New: `GET/POST /api/v1/student/job-alerts`, `PATCH/DELETE /api/v1/student/job-alerts/[id]`, `GET/PUT /api/v1/student/job-preferences`.
- Search scoring stays in `src/lib/student/match.ts`; `src/lib/student/job-search.ts` builds the query, scores, filters by minimum match, sorts and paginates.

## 2026-12-13 career intelligence delta

### Services

| Module | Responsibility |
|--------|----------------|
| `src/lib/career/catalogue.ts` | Static catalogue loader, domain grouping and skill matching (pure) |
| `src/lib/career/evidence.ts` | Evidence strengths and their weights (pure) |
| `src/lib/career/capability.ts` | Reads resume, tests and lessons into a capability profile |
| `src/lib/career/readiness.ts` | Documented readiness score (pure) |
| `src/lib/career/intelligence.ts` | Role cards, live demand counts, role detail, insights |
| `src/lib/career/roadmap.ts` | Plan generation, versioning, milestone updates |
| `src/lib/career/recommendations.ts` | The five recommendation groups |
| `src/lib/career/profile.ts` | Target roles, interests and goal |
| `src/lib/jobs/alerts-runner.ts` | Scheduled alert runner, one notification per window |
| `src/lib/jobs/external.ts` | Licensed feed adapter with de-duplication |
| `src/lib/jobs/cron.ts` | Shared-secret guard for the runners |

### Readiness formula

`technical 30 + projects 15 + assessment 20 + resume 15 + certifications 10 + interview 10 = 100`.

- Technical: weighted share of the role's required skills. Demonstrated 1.0, supported 0.75, declared 0.4, weak 0.15, missing 0.
- Projects: `min(count, 3) / 3 * 80`, plus 20 when one project mentions a required skill.
- Assessment: average daily-test score in the last 60 days.
- Resume: completeness across six sections.
- Certifications: `min(count, 3) * 34`.
- Interview: completed milestones over total milestones in the active roadmap.

The lowest weighted component becomes the priority action. The score is not a hiring probability and the UI says so.

### Recommendation groups

1. Best match: open, eligible, match 60 or more.
2. Almost qualified: 45 or more with one to three missing skills.
3. Prepare for: everything else that is open.
4. High-growth roles: catalogue roles in the domain with a cited outlook.
5. Alternative paths: roles from other domains with readiness 35 or more.

Job rows come from `scanJobs`, which uses the existing match engine. No second formula exists.

### Roadmap rules

- Stages: current assessment, foundation, core skills, hands-on practice, portfolio and resume, job preparation, apply and track.
- Foundation and core milestones exist only for skills without evidence; demonstrated skills get a deeper task instead.
- Horizon is derived from estimated hours at about two hours a day (30, 60, 90 or 180 days).
- A milestone is completed only with evidence of at least 10 characters (the baseline stage accepts a confirmation).
- Regeneration archives the old version, increments the version number and copies completed or in-progress milestones by title.

### Endpoints

- `GET /api/v1/student/career` — dashboard payload.
- `GET /api/v1/student/career/roles`, `GET /api/v1/student/career/roles/[slug]`.
- `GET /api/v1/student/career/insights`, `GET /api/v1/student/career/resources`.
- `GET/PUT /api/v1/student/career/profile`.
- `GET/POST /api/v1/student/career/roadmap`, `PATCH /api/v1/student/career/roadmap/milestones/[id]`.
- `POST /api/v1/internal/alerts/run`, `POST /api/v1/internal/jobs/sync` (both need `x-cron-secret`).
- `PATCH /api/v1/college/companies/[id]` (placement roles, verify an employer).

### Configuration

New optional variables: `CRON_SECRET`, `JOB_FEED_PROVIDER`, `JOB_FEED_URL`, `JOB_FEED_API_KEY`. Without the feed values the sync reports "not configured" and internal roles are unaffected. Without `CRON_SECRET` both internal endpoints return 503.

### Scheduling

Run the alert runner once a day and the feed sync at the provider's update interval, for example:

```
0 6 * * * curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" https://app.example/api/v1/internal/alerts/run
30 6 * * * curl -fsS -X POST -H "x-cron-secret: $CRON_SECRET" https://app.example/api/v1/internal/jobs/sync
```
