# Technical Specification: UniBridge

| | |
|---|---|
| Version | 0.1 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Schema.md, UniBridge_AppFlow.md, UniBridge_security.md, UniBridge_Rules.md |

> The stack below is a recommended default. Swapping a piece (for example Express for Flask or Django) is fine as long as the rules in `UniBridge_security.md` and `UniBridge_Rules.md` are still met.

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
        modules/    # auth, students, colleges, companies, resumes, tests,
                    # videos, library, opportunities, verification, notifications, admin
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

- **Sessions:** opaque random session ID stored in Redis; the browser holds only a cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` prefix). Idle timeout 30 minutes, absolute timeout 12 hours (shorter for admin).
- **Login identifiers:** the login form sends `role`, `organisationCode` (College ID like `COL-7K2M9X` or Company ID like `CMP-4R8T1B`), `memberId` (Student ID, Staff ID, or Recruiter ID), and `password`. The server finds the organisation by its code, then the user by `(organisation, memberId)`, then checks the password. Platform admins sign in with email and password. If any part is wrong, the answer is the same generic error. IDs are not secrets and never replace the password or MFA.
- **Passwords:** Argon2id; minimum 10 characters; checked against common and breached lists.
- **MFA:** TOTP for college, company, and admin accounts.
- **Email tokens:** 32 random bytes, stored hashed, single-use, expire in 30 minutes.
- **RBAC:** roles are `STUDENT`, `COLLEGE_ADMIN`, `FACULTY`, `PLACEMENT`, `LIBRARIAN`, `COMPANY`, `PLATFORM_ADMIN`. A middleware checks the role, and the service layer checks ownership (for example, a faculty member can only see students of their own college).
- **Approval states:** colleges and companies start as `PENDING` and cannot use the platform until approved.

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
| Auth | `POST /auth/register/company` | Public | Register company (pending approval) |
| Auth | `POST /auth/verify-email` | Public | Verify email token |
| Auth | `POST /auth/login` | Public | Body: role, organisationCode, memberId, password (admin: email, password) |
| Auth | `POST /auth/logout` | Any | End session |
| Auth | `GET /auth/organisations/lookup?code=` | Public | Optional: shows the organisation name for a code so the user can confirm it; rate limited and returns the same shape for unknown codes |
| Auth | `POST /auth/password/forgot`, `POST /auth/password/reset` | Public | Reset flow |
| Auth | `POST /auth/mfa/setup`, `POST /auth/mfa/verify` | Logged in | TOTP |
| Student | `GET/PATCH /students/me` | Student | Own profile |
| Resume | `GET/PUT /resumes/me` | Student | Resume data |
| Resume | `GET /resumes/me/pdf` | Student | Download PDF |
| Resume | `PATCH /resumes/me/visibility` | Student | Private or visible |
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
| Opportunities | `GET /opportunities` | Student | Browse |
| Opportunities | `POST /opportunities` | Company, placement | Post |
| Applications | `POST /opportunities/:id/apply` | Student | Apply |
| Applications | `GET /opportunities/:id/applications` | Poster | Applicants |
| Resume search | `GET /company/resumes?domain=&skills=&college=&year=` | Company | Search visible resumes |
| Shortlist | `POST /company/shortlist` | Company | Save candidate |
| Verification | `POST /verifications` | Company | Request background check |
| Verification | `GET /verifications/incoming` | College (placement) | See requests |
| Verification | `POST /verifications/:id/consent` | Student | Approve or reject |
| Verification | `POST /verifications/:id/respond` | College (placement) | Send answer |
| College | `GET /college/students`, `PATCH /college/students/:id` | College admin | Approve or remove students |
| College | `GET /college/analytics` | College | Progress reports |
| Admin | `GET /admin/pending`, `POST /admin/approve/:id` | Platform admin | Approvals |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` | Any | In-app notices |

## 6. Key Technical Designs

### 6.1 Resume Search
- Only resumes with `visibility = COMPANY_VISIBLE` and a verified, approved student are searchable.
- PostgreSQL full-text search index on skills, education, and projects, plus filters on domain, college, year, and score band.
- Contact details are shown only after the student applies or approves contact.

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

### 6.5 Background Verification
1. Company sends a request naming the student and the details it wants (for example enrolment, course, marks, attendance, conduct).
2. The student gets a notification and approves or rejects it.
3. If approved, the college's placement officer sees the request and replies with an official answer.
4. The company sees only the approved details. Every step is written to the audit log.
5. Requests expire after a set time if unanswered.

### 6.6 Notifications
- Events (approval, new opportunity, application update, verification step) create a notification row and queue an email.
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
| Resume search p95 | under 800 ms |
| Daily test submit | under 300 ms |
| Concurrent users (launch) | 1,000 |

## 11. Observability

- Structured JSON logs with request ID, user ID, and role. No passwords, tokens, or full resume content in logs.
- Alerts on error spikes, many failed logins, and unusual download volume.
