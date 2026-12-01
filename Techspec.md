# Technical Specification: UniBridge

| | |
|---|---|
| Version | 0.2 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Schema.md, UniBridge_AppFlow.md, UniBridge_security.md, UniBridge_Rules.md |

> The stack below is a recommended default. Swapping a piece (for example Express for Flask or Django) is fine as long as the rules in `UniBridge_security.md` and `UniBridge_Rules.md` are still met.

> **Current build (1 December 2026).** The repository is a single Next.js 15 app using the App Router. Server code and the versioned API live in `src/app/api/v1/**/route.ts` and `src/lib/**`, not in a separate Express service or the `apps/*` monorepo layout drawn below. That layout remains the long-term target if the API is split out; the security and validation rules are unchanged. The placement endpoints are documented in `docs/placements.md`.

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
| Database | PostgreSQL 16 | Full-text search for resumes and books |
| Cache / queue | Redis | Sessions, rate limiting, job queue (BullMQ) |
| Password hashing | Argon2id | |
| File storage | S3-compatible bucket (AWS S3 / Cloudflare R2) | Private bucket, signed URLs |
| Video delivery | Signed URLs; optional managed video service (Mux / Cloudinary) for transcoding | |
| Email | Transactional email provider (SES, Resend, or similar) | |
| PDF generation | `pdf-lib` or `pdfkit` | No headless browser, to avoid SSRF risk |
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

> **Current build (1 December 2026).** Sessions are opaque tokens stored hashed in PostgreSQL (`sessions`), not Redis. Password hashing uses Argon2id, CSRF uses a double-submit token plus an origin check, and every `/api/v1/college/*` route passes through `requireCollegeSession` with a role list and a per-staff rate limit. The Redis-backed session store and shared queue are still planned.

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
| College | `GET /college/students`, `PATCH /college/students/:id` | College admin | Approve or remove students |
| College | `GET /college/analytics` | College | Progress reports |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` | Any | In-app notices |

> **Implemented route grouping (1 December 2026).** The first build versioned everything under `/api/v1`, so the placement endpoints live under `/college/*` rather than the `/placement/*` grouping in the original plan. College ownership always comes from the staff session, not from the URL. See `docs/placements.md` for the request and response shapes.

## 6. Key Technical Designs

### 6.1 Smart Job Matching
- Jobs are posted by the college placement cell with domain, required skills, minimum score, graduation year, location, work mode, and deadline.
- A worker computes a **match score (0 to 100)** for each eligible student and job and stores it with the reasons in `job_recommendations`, so the "Jobs for you" page opens fast.
- **Components:** domain fit 30%; skills fit 25% (resume skills against required skills); performance 20% (average of the last 30 days of daily test scores against the job's minimum score); progress 15% (streak, tests per week, course completion); eligibility and preferences 10% (graduation year, location, work mode).
- **Not eligible:** wrong graduation year, closed job, or passed deadline. A job that needs a higher score is shown as "Not eligible yet" with the gap and the student's weak topic.
- **Recompute when:** a daily test is submitted, the resume or preferences change, a job is created or edited, and nightly. Triggers go through the Redis queue and are de-duplicated per student.
- **Fairness:** only learning and profile data goes into the engine. Gender, religion, caste, disability, and other personal traits are never read; a unit test checks the list of inputs.
- **"Why you match":** the stored reasons, showing points per component, matched skills, and the weak topic.
- **Search:** PostgreSQL full-text search on title and description, with filters for domain, type, location, work mode, and deadline. Results are ordered by match score unless the student picks another sort.

### 6.2 Video Upload and Streaming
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
- Books have total copies and available copies. Issue and return change `available_copies` inside a database transaction so the count never goes below zero.
- Status shown to students: `IN_STOCK` when available copies > 0, otherwise `OUT_OF_STOCK`.
- **College update screen:** the Library section lets the librarian add, edit, hide, adjust stock, import, issue, and return. Every change writes a row to `book_stock_log` (who, when, how many, reason) in the same transaction.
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

**Current implementation (1 December 2026).** The placement side of this flow is live. `/college/placements` renders a server-side board from `getPlacementBoard`, which reads `Opportunity` and `Application` rows for the signed-in staff member's college. The board supports `q` search over title, employer, and domain, plus `OPEN` and `CLOSED` filters where a drive counts as open only while `isOpen` is true and its `applyBy` date has not passed. Publishing, closing, reopening, and status changes call the `/api/v1/college/*` endpoints listed above; every write requires a CSRF token and one of the `PLACEMENT` or `COLLEGE_ADMIN` roles. Marking a student placed sets the application to `JOINED`, writes an in-app notification, and records `college.application.status_changed` in the audit log. A withdrawn application cannot be moved by staff (409 `APPLICATION_WITHDRAWN`). The student-facing job list, apply flow, and match engine are separate work that the placement screens will read from.

### 6.6 Notifications
- Events (approval, new matched job, application update) create a notification row and queue an email.
- Email sending runs in the worker with retries.

## 7. Configuration and Secrets

Environment variables (never committed): `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `CSRF_SECRET`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `EMAIL_API_KEY`, `APP_URL`, `API_URL`, `SENTRY_DSN`.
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
