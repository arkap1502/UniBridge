# Project Tracker: UniBridge

| | |
|---|---|
| Started | 2026-11-24 |
| Current phase | Phase 4 (in progress) |
| Overall status | In development |
| Last updated | 2026-12-01 |

**Legend:** `[ ]` not started, `[~]` in progress, `[x]` done, `[!]` blocked

> Update this file whenever a task changes state. Keep notes short.

---

## 1. Progress Summary

| Phase | Name | Status | Planned | Actual |
|-------|------|--------|---------|--------|
| 0 | Setup and foundations | In progress | Week 1 | |
| 1 | Accounts and security core | In progress | Weeks 2-3 | |
| 2 | Student features | Not started | Weeks 4-6 | |
| 3 | College features | Not started | Weeks 7-9 | |
| 4 | Jobs, matching, and applying | In progress | Weeks 10-12 | Placement cell and college placement overview live; match engine and student apply flow pending |
| 5 | Notifications, hardening, launch | Not started | Weeks 13-14 | |

## 2. Task Checklist

### Phase 0: Setup and Foundations
- [x] Repository and folder layout (single Next.js app; API routes under `/api/v1`)
- [~] TypeScript strict mode on; ESLint/Prettier and commit hooks still to add
- [x] Prisma + PostgreSQL 17 schema and first migration (`prisma/migrations/*_init`); Redis still pending
- [ ] Express app: health check, logging, error handler (not used; route handlers instead)
- [x] Next.js app: base layout, design tokens from `UniBridge_UI_Design.pptx`, auth screens
- [ ] GitHub Actions: lint, type-check, test, audit
- [x] `.env.example`, `.env` ignored; secret scanning and Dependabot still to add
- [x] Security headers, CSP with nonce, body size limit, origin allow-list (Next middleware + route helpers)

### Phase 1: Accounts and Security Core
- [x] Core tables and migrations (`users`, `colleges`, `college_staff`, `students`, `sessions`, `email_tokens`, `rate_limits`, `audit_logs`)
- [x] Student registration
- [x] College registration
- [x] Email verification (hashed single-use token, 30-minute expiry)
- [x] College ID issued on approval (registration stores no code; approved seed college has one)
- [x] Registration forms with full details per role
- [x] Login page: College ID + member ID + password
- [x] Generic login errors and per-college rate limit
- [x] Login, logout, server-side sessions (hashed token, rotation, idle/absolute timeout)
- [x] CSRF protection (double-submit + origin check)
- [x] Password reset
- [x] Password strength and breached-password check
- [~] Role checks in session context; middleware ownership checks per module still to add
- [ ] Internal back-office: approve colleges
- [~] Student approval flag exists; college approval UI pending
- [ ] Student ID list upload (CSV)
- [ ] MFA (TOTP) for college accounts
- [x] Login rate limits and lockout
- [x] Audit log for sensitive actions
- [x] Role dashboards (shells)
- [ ] Access-control tests for all routes so far

### Phase 2: Student Features
- [ ] Student profile, domain selection, job preferences
- [ ] Resume builder: all sections
- [ ] Resume templates and preview
- [ ] Resume PDF export
- [ ] Question bank and question entry
- [ ] Daily test: generate, answer, score
- [ ] Progress dashboard
- [ ] Privacy page (data used for matching)
- [ ] Student dashboard summary

### Phase 3: College Features
- [ ] Student roster and filters
- [ ] Analytics by department, year, student
- [ ] Courses and video records
- [ ] Pre-signed video upload
- [ ] Upload scan job
- [ ] Signed streaming URLs
- [ ] Student learning pages and progress saving
- [ ] Library section: add, edit, hide books
- [ ] Library: categories
- [ ] Library: stock adjustments and stock log
- [ ] Library: CSV import (preview + commit)
- [ ] Library: issue and return (transactional)
- [ ] Library: reports (out of stock, low stock, overdue, most issued)
- [ ] Library: student search and stock status
- [ ] Announcements
- [ ] Staff accounts and permissions

### Phase 4: Jobs, Matching, and Applying
- [x] Placement cell: create, edit, close jobs and internships
- [ ] Match engine: domain, skills, performance, progress, eligibility
- [ ] Recompute triggers (after test, resume change, job change, nightly)
- [ ] "Jobs for you" page with match % and "Why you match"
- [ ] "Improve to qualify" hints
- [ ] Job search and filters
- [ ] Save a job
- [ ] Apply flow with resume PDF copy
- [ ] Withdraw an application
- [ ] "My applications" page with statuses
- [x] Placement cell applicants page
- [x] Status updates and mark placed
- [x] Placement overview for the college
- [x] Placement board search, open/closed filters, and CSV export
- [x] Expired-drive handling and live placement counts on `/college`
- [ ] Test: personal traits are never used in matching
- [ ] Eligibility and ownership checks on apply, withdraw, status change

### Phase 5: Notifications, Hardening, Launch
- [ ] In-app notifications
- [ ] Email notifications with retries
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

## 3. Security Status

Track each protection from `UniBridge_security.md`.

| Area | Status | Notes |
|------|--------|-------|
| SQL injection defences | [ ] | |
| XSS defences and CSP | [ ] | |
| Command injection / RCE | [ ] | |
| File inclusion / path traversal | [ ] | |
| Authentication and MFA | [ ] | |
| Brute-force / credential stuffing | [ ] | |
| Session security | [ ] | |
| Clickjacking | [ ] | |
| DoS / DDoS | [ ] | |
| HTTPS / MitM | [ ] | |
| DNS protections | [ ] | |
| CSRF | [ ] | |
| SSRF | [ ] | |
| XXE | [ ] | |
| Upload and malware protection | [ ] | |
| Dependency scanning | [ ] | |
| Login identifiers (college ID + member ID) | [ ] | |
| CSV import protections | [ ] | |
| Access control (IDOR) tests | [ ] | |
| Matching fairness (no personal traits) | [ ] | |
| Backups and recovery | [ ] | |

## 4. Decisions Log

| Date | Decision | Reason |
|------|----------|--------|
| | Project name: UniBridge | Chosen by the project owner |
| | Scope narrowed to students and colleges; employer accounts and background checks moved to later | Focus on matching students with jobs and applying |
| | Jobs are posted by college placement cells; external feeds later | No employer logins in the first release |
| | Server-side sessions in Redis instead of JWT | Easy to revoke; fewer token risks |
| | PostgreSQL + Prisma | Strong relations; parameterised queries |
| | Match scores computed in a worker and stored | Fast "Jobs for you" page |
| | PDF generated with a library, not a headless browser | Avoids SSRF and heavy infrastructure |
| 2026-11-24 | Temporary `DEV_AUTH_BYPASS` switch opens `/dashboard` without a session while dashboard screens are designed | Auth screens stay built and untouched; the flag is ignored when `NODE_ENV=production` and is disabled by removing it from `.env`. Currently set to `false`, so the login guard is active |
| 2026-11-26 | Dev server runs on Turbopack (`npm run dev`; webpack kept as `npm run dev:webpack`) and `next.config.ts` pins `outputFileTracingRoot` / `turbopack.root` to the project folder | A stray `package-lock.json` in the home folder made Next.js watch and trace the whole OneDrive-synced user profile, so every request recompiled. Startup dropped from 15.6s to 3.3s and warm page loads from repeated recompiles to ~0.4s |
| 2026-11-25 | Development-only demo accounts (`COL-DEMO26`, student `DEMO2026`, staff `DEMO-STAFF`, shared password `Demo#Bridge26`) created on demand by `src/lib/demo.ts`, with Demo student / Demo college buttons on `/login` that fill the form before Sign in | Lets the student and college journeys be shown without registering an account; the accounts are verified and approved up front, and `env.demoAccounts` is false in production so nothing is created or shown there |
| 2026-11-25 | Dashboard screens reproduced from `UniBridge_UI_Design.pptx` slides 3–8: ink sidebar shell plus `/dashboard`, `/jobs`, `/jobs/sw-developer-intern`, `/applications`, `/college` and `/library`, using the deck's own copy and samples from `src/lib/deck-data.ts` with inline SVG charts | The deck is the design source of truth, so the 960×540pt grid, colours and text are copied instead of reinterpreted. Nav entries the deck shows without a designed screen stay non-interactive until those screens exist |
| 2026-11-25 | College screens are staff-only: `COLLEGE_ROLES` (`COLLEGE_ADMIN`, `FACULTY`, `PLACEMENT`, `LIBRARIAN`) live in `src/lib/viewer.ts`, and `/college` redirects any other signed-in role to `/dashboard` | Students could open `/college` by typing the URL even though it is not in their navigation; now the role is checked server-side before the page renders |

| 2026-11-24 | Password rules relaxed in development only: 8-character minimum, any two character classes, no breached-list lookup and no name/ID reuse check | Test accounts are quick to create locally; `NODE_ENV=production` keeps the full policy (10 characters, 3 classes, breached-password check). Remove the `PASSWORD_RULES.relaxed` branches in `src/lib/validation/auth.ts` and `src/lib/auth/password.ts` before launch |
| 2026-12-01 | `/college/placements` is now a live placement workspace: the board reads `Opportunity` and `Application` through `getPlacementBoard`, supports search and open/closed filters, publishes drives, closes and reopens them, opens an applicant drawer and moves each application through `APPLIED → SHORTLISTED → INTERVIEW → OFFERED → REJECTED → JOINED`, with "Mark placed" recording `JOINED` | Replaces the static deck mock. Expired deadlines are shown as `Expired` and excluded from the open-drive count; `/college` reuses the same board for the placement cards and counts. The existing `applicationStatusSchema` and `requireCollegeSession("write", PLACEMENT_ROLES)` guard every write |

## 5. Open Questions

| # | Question | Owner | Status |
|---|----------|-------|--------|
| 1 | Final match weights (30 / 25 / 20 / 15 / 10) after testing with real data | | Open |
| 2 | Who writes the first question banks per domain? | | Open |
| 3 | Which external job feeds, if any, are allowed? | | Open |
| 4 | Which regions and laws apply (data protection, student data)? | | Open |
| 5 | Hosting provider and budget | | Open |

## 6. Bugs and Issues

| ID | Description | Severity | Status | Fix |
|----|-------------|----------|--------|-----|
| | | | | |

## 7. Weekly Log

| Week | What was done | Blockers | Next |
|------|---------------|----------|------|
| 1 | | | |
