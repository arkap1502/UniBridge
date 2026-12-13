# Project Tracker: UniBridge

| | |
|---|---|
| Started | 2026-11-24 |
| Current phase | Phase 2/3 (in progress), Phase 4 partly done |
| Overall status | In development |
| Last updated | 2026-12-13 |

**Legend:** `[ ]` not started, `[~]` in progress, `[x]` done, `[!]` blocked

> Update this file whenever a task changes state. Keep notes short.
>
> **How to read this file.** "API" means a server route and service exist and enforce
> roles. "Screen" means the page shows live data. Some screens still render design-sample
> data from `src/lib/app-data.ts` and `src/lib/deck-data.ts`; those are marked as mock.

---

## 1. Progress Summary

| Phase | Name | Status | Planned | Actual |
|-------|------|--------|---------|--------|
| 0 | Setup and foundations | Done except CI | Week 1 | Single Next.js 15 app, Prisma and PostgreSQL 17 work; no CI pipeline yet |
| 1 | Accounts and security core | Mostly done | Weeks 2-3 | Register, verify, login, reset, sessions, CSRF, rate limits, audit log live. College approval back-office, student CSV upload and MFA pending |
| 2 | Student features | API done, screens mock | Weeks 4-6 | Profile, resume, daily test, progress, learn and privacy APIs exist; the pages still show design data |
| 3 | College features | Mostly done | Weeks 7-9 | Roster, verifications, analytics, videos, staff and library live. Stock log, CSV import and reports pending |
| 4 | Jobs, matching, and applying | API done, jobs screen mock | Weeks 10-12 | Placement board, student jobs API, apply, withdraw, save and applications API live; the Jobs and Applications pages still show design data |
| 5 | Notifications, hardening, launch | In progress | Weeks 13-14 | In-app notifications live; email exists for verify, reset and staff invite only |
| — | Meetings (added after the plan) | Done | Not planned | Instant WebRTC rooms at `/meet` |

## 2. Task Checklist

### Phase 0: Setup and Foundations
- [x] Repository and folder layout (single Next.js app; API routes under `/api/v1`)
- [~] TypeScript strict mode on; ESLint/Prettier and commit hooks still to add
- [x] Prisma + PostgreSQL 17 schema and migrations (`prisma/migrations/*`)
- [ ] Express app: health check, logging, error handler (not used; route handlers instead)
- [x] Next.js app: base layout, design tokens from `UniBridge_UI_Design.pptx`, auth screens
- [ ] GitHub Actions: lint, type-check, test, audit
- [x] `.env.example`, `.env` ignored; secret scanning and Dependabot still to add
- [x] Security headers, CSP with nonce, body size limit, origin allow-list (Next middleware + route helpers)

### Phase 1: Accounts and Security Core
- [x] Core tables (`users`, `colleges`, `college_staff`, `students`, `sessions`, `email_tokens`, `rate_limits`, `audit_logs`)
- [x] Student registration
- [x] College registration
- [x] Email verification (hashed single-use token, 30-minute expiry)
- [x] College ID issued on approval (registration stores no code; approved seed college has one)
- [x] Registration forms with full details per role
- [x] Login page: College ID + member ID + password
- [x] Generic login errors; per-IP, per-college and per-account rate limits
- [x] Login, logout, server-side sessions (hashed token, rotation, idle/absolute timeout)
- [x] CSRF protection (double-submit + origin check)
- [x] Password reset
- [x] Password strength and breached-password check
- [~] Role checks in session context; middleware ownership checks per module still to add
- [ ] Internal back-office: approve colleges
- [x] Student verification by the college (`/college/verifications`)
- [ ] Student ID list upload (CSV)
- [ ] MFA (TOTP) for college accounts
- [x] Audit log for sensitive actions
- [x] Role dashboards (shells)
- [ ] Access-control tests for all routes so far

### Phase 2: Student Features
- [x] Student profile API (read and update, domain and job preferences)
- [ ] Student profile page (no `/profile` screen yet)
- [x] Resume builder API: all sections, one transaction
- [ ] Resume PDF export (the API stores a resume key only; no PDF is generated)
- [ ] Resume screen uses live data (still design data)
- [x] Question bank tables and seed questions
- [x] Daily test API: pick, answer, score on the server, streak and 30-day average
- [ ] Daily test screen uses live data (the quiz is local only)
- [x] Progress API: history, topics, streak
- [ ] Progress screen uses live data
- [x] Privacy page (shows what is shared) — toggles are display only
- [ ] Student dashboard uses live data
- [x] Student library: search, borrow, hold, return, request a title, resources
- [ ] Student learn screen uses live data (courses API exists)

### Phase 3: College Features
- [x] Student roster and filters (`/college/students`)
- [x] Student verification queue (`/college/verifications`)
- [x] Student detail page
- [x] Analytics by department, year, student (`/college/analytics`)
- [x] Courses and video records (`/college/videos`)
- [ ] Pre-signed video upload (a storage key is recorded; no upload yet)
- [ ] Upload scan job
- [ ] Signed streaming URLs (links only play when a public https key is stored)
- [x] Student learning pages and progress saving (API only; page is mock)
- [x] Library section: add, edit, hide books (`/library` staff view)
- [x] Library: categories
- [ ] Library: stock adjustments with a reason and stock log
- [ ] Library: CSV import (there is no import route)
- [x] Library: issue by Student ID and return (transactional)
- [x] Library: holds queue, purchase requests, due reminders
- [x] Library: digital resources (notes, papers, journals)
- [ ] Library: reports (out of stock, low stock, overdue, most issued)
- [x] Library: student search, borrow, return and stock status
- [ ] Announcements
- [x] Staff accounts and permissions (`/college/staff`)

### Phase 4: Jobs, Matching, and Applying
- [x] Placement cell: create, edit, close jobs and internships
- [x] Match engine: domain, skills, performance, progress, eligibility and preferences
- [~] Match scores are computed when the page or API is called, not stored or pre-computed
- [~] Scores refresh on every read of the jobs list. Saved-recording to `job_recommendations` is not built
- [x] Job list, detail, save and apply APIs with eligibility checks
- [x] Withdraw an application API
- [x] My applications API
- [ ] "Jobs for you" screen uses live data (still design data)
- [ ] "My applications" screen uses live data (still design data)
- [x] Placement cell applicants page
- [x] Status updates and mark placed
- [x] Placement overview for the college
- [x] Placement board search, open/closed filters, and CSV export
- [x] Expired-drive handling and live placement counts on `/college`
- [x] Test: personal traits are never used in matching (the input type has no such field)
- [x] Eligibility and ownership checks on apply, withdraw, status change
- [ ] Application PDF copy saved at apply time (a key is written; no file is generated)

### Phase 5: Notifications, Hardening, Launch
- [x] In-app notifications (application, verification, library, daily test, meeting)
- [ ] Email notifications for these events with retries
- [ ] UniBridge_security.md pre-launch checklist complete
- [ ] OWASP ZAP scan and fixes
- [ ] Semgrep scan and fixes
- [ ] Independent review: auth and access control
- [ ] k6 load tests
- [ ] Accessibility pass
- [ ] Mobile layout pass
- [ ] Backup and restore drill
- [ ] Cloudflare: WAF, DDoS rules, DNSSEC, HSTS
- [ ] Monitoring and alerts
- [ ] Privacy policy and terms
- [ ] Data export and delete options
- [ ] Staging rehearsal
- [ ] Production deploy

### Meetings (unplanned, shipped)
- [x] Create a room, join by code, presence and WebRTC signalling (`/meet`, `/meet/[code]`)
- [x] Host or staff can end a room
- [x] Per-user rate limits for poll and write
- [x] Room is scoped to the caller's college
- [ ] TURN server for strict networks
- [ ] Room recording (deliberately out of scope)

## 3. Security Status

Track each protection from `UniBridge_security.md`.

| Area | Status | Notes |
|------|--------|-------|
| SQL injection defences | [x] | Prisma; three raw queries use tagged templates with parameters |
| XSS defences and CSP | [x] | React escaping, CSP with nonce, no `dangerouslySetInnerHTML` |
| Command injection / RCE | [x] | No shell, no `eval`, no dynamic import |
| File inclusion / path traversal | [x] | No user-controlled paths; storage keys are generated or checked |
| Authentication and MFA | [~] | Password auth done; MFA not built |
| Brute-force / credential stuffing | [~] | Rate limits and lockout done; CAPTCHA not built |
| Session security | [x] | Hashed token in PostgreSQL, HttpOnly, rotation, timeouts |
| Clickjacking | [x] | `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| DoS / DDoS | [~] | Per-route limits and body cap done; edge protection pending |
| HTTPS / MitM | [~] | HSTS header in production; hosting not configured |
| DNS protections | [ ] | Pending hosting |
| CSRF | [x] | Double-submit token plus origin check on writes |
| SSRF | [x] | No server-side fetch of user URLs; `info_url` shown as a link only |
| XXE | [x] | No XML parsing |
| Upload and malware protection | [ ] | No real upload yet; no scanner |
| Dependency scanning | [ ] | No CI or audit job yet |
| Login identifiers (college ID + member ID) | [x] | College resolved first, user found inside it |
| CSV import protections | [ ] | Import not built |
| Access control (IDOR) tests | [~] | Scoping is in every query; no automated tests |
| Matching fairness (no personal traits) | [x] | Input type has no personal fields |
| Backups and recovery | [ ] | Pending hosting |
| Meetings (WebRTC signalling) | [x] | College-scoped rooms, per-user limits, no media on the server |

## 4. Decisions Log

| Date | Decision | Reason |
|------|----------|--------|
| | Project name: UniBridge | Chosen by the project owner |
| | Scope narrowed to students and colleges; employer accounts and background checks moved to later | Focus on matching students with jobs and applying |
| | Jobs are posted by college placement cells; external feeds later | No employer logins in the first release |
| | Server-side sessions in PostgreSQL instead of Redis | No extra service to run; sessions are revocable. Redis is still the plan for queues |
| | PostgreSQL + Prisma | Strong relations; parameterised queries |
| | Match scores computed on request | Avoids a worker and a queue in the first build; scores are fast enough on 60 drives. Storing them in `job_recommendations` is still the target |
| | PDF generated with a library, not a headless browser | Avoids SSRF and heavy infrastructure |
| 2026-11-24 | Temporary `DEV_AUTH_BYPASS` switch opens `/dashboard` without a session while dashboard screens are designed | Auth screens stay built and untouched; the flag is ignored when `NODE_ENV=production` and is disabled by removing it from `.env`. Currently set to `false`, so the login guard is active |
| 2026-11-25 | Development-only demo accounts (`COL-DEMO26`, student `DEMO2026`, staff `DEMO-STAFF`, shared password `Demo#Bridge26`) created on demand by `src/lib/demo.ts`, with Demo student / Demo college buttons on `/login` | Lets both journeys be shown without registering; `env.demoAccounts` is false in production |
| 2026-11-25 | College screens are staff-only: `COLLEGE_ROLES` live in `src/lib/viewer.ts`, and `/college` redirects any other signed-in role to `/dashboard` | The role is checked server-side before the page renders |
| 2026-11-26 | Dev server runs on Turbopack and `next.config.ts` pins `outputFileTracingRoot` / `turbopack.root` | A stray lock file in the home folder made Next.js watch the whole OneDrive profile |
| 2026-12-01 | `/college/placements` is a live placement workspace | Replaces the static deck mock |
| 2026-12-02 | Student library is self-service: borrow, hold, return and request from `/library`, with a desk view for staff | Removes the librarian-only bottleneck and keeps stock correct with row locks |
| 2026-12-03 | Digital library resources are stored as private storage keys and shown only when a public `https` link is stored | No file serving is built yet, so a private key must not leak into a link |
| 2026-12-04 | Meetings use WebRTC peer-to-peer with database-backed signalling polling, not a WebSocket server | Works on one Next.js process with no media server. Media never touches the server |
| 2026-12-05 | Rate limits are fixed-window counters in PostgreSQL with one atomic upsert | No Redis yet, and concurrent requests cannot lose a count |

## 5. Open Questions

| # | Question | Owner | Status |
|---|----------|-------|--------|
| 1 | Final match weights (30 / 25 / 20 / 15 / 10) after testing with real data | | Open |
| 2 | Who writes the first question banks per domain? | | Open |
| 3 | Which external job feeds, if any, are allowed? | | Open |
| 4 | Which regions and laws apply (data protection, student data)? | | Open |
| 5 | Hosting provider and budget | | Open |
| 6 | Do we keep meetings, or move them to the planned "live classes" release? | | Open |
| 7 | Should match scores be stored, or stay computed on request? | | Open |

## 6. Bugs and Issues

| ID | Description | Severity | Status | Fix |
|----|-------------|----------|--------|-----|
| B1 | Student pages (dashboard, resume, daily test, progress, learn, jobs, applications, privacy toggles, college staff list) render design-sample data, so the API work is not visible in the browser | High | Open | Wire each page to its `src/lib/**` function |
| B2 | Privacy toggles are static and do not save | Medium | Open | Connect `/api/v1/student/privacy` |

## 7. Weekly Log

| Week | What was done | Blockers | Next |
|------|---------------|----------|------|
| 1 | Auth screens, database, sessions, CSRF, rate limits, audit log | | Student features |
| 2 | Student APIs, college roster, analytics, videos, staff | | Library |
| 3 | Library (books, holds, requests, resources, loans), placements | | Jobs screen |
| 4 | Student jobs API, apply and withdraw, meetings | Design data still on many screens | Wire the student screens to the APIs |

## Build update — 2026-12-13 (student, platform, library, announcements)

Implemented and checked by hand against a running dev server (demo accounts from `prisma/seed.ts`):

- Student screens now read real data: dashboard, jobs, job detail, applications, daily test, progress, learn, resume, profile, privacy, notifications, announcements.
- Resume editor writes to PostgreSQL and `GET /api/v1/student/resume/pdf` returns a real PDF.
- Applying stores a frozen resume snapshot and the exact PDF in `applications.resume_pdf` / `resume_snapshot`; students and placement staff can download it.
- Platform admin area: `/platform/login`, `/platform`, `POST /api/v1/platform/colleges/[id]` (approve, reject, suspend, reactivate). Approval issues a unique `COL-XXXXXX` code and writes an audit row.
- Library: `book_stock_log` table with reason-coded adjustments, CSV import (preview + commit, 200 rows / 200 KB, formula-injection block), and four reports at `/library/reports`.
- Announcements: `announcements` table, staff composer at `/college/announcements`, published notices at `/announcements`.
- Application emails now go through `notifyUser` (in-app row first, best-effort email).

Still open: load testing, full automated test suite, video upload/storage adapter, library CSV export, MFA, and the remaining doc-flagged gaps.

## Build update — 2026-12-13 (job discovery)

- `/jobs` is a three-column search page: shortcut nav, filter form, results, and a side rail with profile strength, skill gaps and preferences. Filters are URL parameters and hit the database.
- Search supports keywords, employment type, experience level, work mode, location, company, domain, date posted, deadline, minimum match and verified employers, with sorting and pagination (10 per page).
- Smart search is a deterministic keyword parser (`src/lib/student/smart-search.ts`). It is not AI and the page says so.
- New pages: `/jobs/saved`, `/jobs/alerts`, `/jobs/preferences`, `/companies/[id]`. `/applications` has status filters, an update column and a stage tracker.
- `Company`, `JobAlert`, `JobPreference` and `JobReport` tables added. Placement staff creating a drive now create or reuse a company row.
- The match formula moved to `src/lib/student/match.ts` unchanged (30/25/20/15/10). Unit tests cover it and the parser.
- Tests: `npm test` (11 passing). CI workflow runs typecheck, tests and build.
- Still open: external job providers (no credentials, no adapter call site), employer self-service accounts, scheduled alert email (needs a cron with CRON_SECRET), salary filters beyond the stored range.

## Build update — 2026-12-13 (career intelligence and roadmaps)

- New career section: `/career` (dashboard), `/career/roles`, `/career/roles/[slug]`, `/career/roadmap`, `/career/skills`, `/career/insights`, `/career/profile`. A second nav group, "Career plan", links them.
- Capability profile is computed on read from resume, projects, certificates, daily-test topics and finished lessons. A declared skill is labelled differently from a demonstrated one. Choosing a domain never counts as proof of a skill.
- Recommendation groups: best match, almost qualified, prepare for, high-growth roles, alternative paths. Each row carries the reason and a labelled estimate.
- Career catalogue: 33 roles across 8 domain families, stored in `career_roles`, with 3 cited sources and 29 checked learning resources.
- Roadmap generation writes versioned plans with 7 stages and 14 milestones. Regenerating archives the old version and copies completed milestones by title.
- Readiness is a separate, documented score (30/15/20/15/10/10) from the job match percentage.
- Cron endpoints exist for alerts (`POST /api/v1/internal/alerts/run`) and the external feed (`POST /api/v1/internal/jobs/sync`). Both stay closed until `CRON_SECRET` is set.
- Salary filter added to job search; the drive form now collects employment type, experience level and salary range; placement staff can verify employers from `/college/placements`.
- Tests: `npm test` (28 passing). Typecheck and production build pass.
- Still open: external feed needs credentials, alert emails need a scheduler, mobile layout not viewed in a browser, no database integration tests for the career tables.
