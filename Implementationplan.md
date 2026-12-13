# Implementation Plan: UniBridge

| | |
|---|---|
| Version | 0.3 (Draft) |
| Related docs | UniBridge_PRD.md, UniBridge_Techspec.md, UniBridge_Schema.md, UniBridge_Tracker.md, UniBridge_Rules.md, UniBridge_security.md |

> Time estimates assume one to three developers working part time. Adjust them as the team becomes clearer. Progress is recorded in `UniBridge_Tracker.md`.

---

## 1. Approach

- Build in **thin vertical slices**: each phase ends with something that works from the browser to the database.
- **Security is part of every phase**, not a final step. Each phase has a security task list taken from `UniBridge_security.md`.
- Write the access-control test for an endpoint at the same time as the endpoint.
- A phase is done only when its **exit criteria** are met.

## 2. Phase Overview

| Phase | Name | Duration | Result |
|-------|------|----------|--------|
| 0 | Setup and foundations | 1 week | Repo, CI, database, empty app running |
| 1 | Accounts and security core | 2 weeks | Register, verify, login with IDs, roles, college approval |
| 2 | Student features | 3 weeks | Resume, daily tests, progress |
| 3 | College features | 3 weeks | Students, videos, library, analytics |
| 4 | Jobs, matching, and applying | 3 weeks | Placement cell postings, match scores, search, apply, tracking |
| 5 | Notifications, hardening, launch | 2 weeks | Alerts, security testing, load test, deployment |

Total: about 14 weeks.

## 3. Phase Details

### Phase 0: Setup and Foundations (Week 1)

**Tasks**
- Create the repository and folder layout from `UniBridge_Techspec.md`.
- Set up TypeScript, ESLint, Prettier, and commit hooks.
- Set up PostgreSQL, Redis, and Prisma; add the first migration (extensions, enums).
- Create the Express app with health check, structured logging, and error handler.
- Create the Next.js app with base layout and design tokens (navy, teal, amber, light grey).
- Set up GitHub Actions: lint, type-check, test, `npm audit`.
- Add `.env.example`, secret scanning, and Dependabot.

**Security tasks**
- Add Helmet, CORS allow-list, body size limit, and request ID middleware.
- Add secret scanning to CI.

**Exit criteria**
- `npm run dev` starts web and the API routes against PostgreSQL. Redis is not used.
- CI passes on the main branch. **No CI pipeline exists yet.**

### Phase 1: Accounts and Security Core (Weeks 2 to 3)

**Tasks**
- Tables: users, email_tokens, colleges, departments, staff, students, audit_logs.
- Registration for student and college; email verification.
- Platform issues a unique College ID when a college is approved; staff and student IDs are stored per college.
- Registration forms collect the full details listed in `UniBridge_README.md` (Login and IDs).
- Login page with Student and College tabs: College ID + member ID + password; generic errors; "Forgot my ID" sent to the registered email.
- Login and logout with server-side sessions (PostgreSQL, not Redis); CSRF tokens.
- Password reset; password strength and breached-password check.
- Role middleware and ownership checks.
- Internal back-office screen for the platform team to approve colleges.
- College approves students; optional Student ID list upload (CSV).
- MFA (TOTP) for college accounts.
- Role-based dashboards (empty shells).

**Security tasks**
- Argon2id hashing, login rate limits, account lockout, generic error messages.
- Session rotation on login; idle and absolute timeouts.
- Audit log entries for login, approval, and role changes.

**Exit criteria**
- Students and colleges can register, verify, get approved, and log in.
- Tests prove a student cannot open college routes, and users from one college cannot see another's data.

### Phase 2: Student Features (Weeks 4 to 6)

**Tasks**
- Student profile, domain selection, and job preferences (location, work mode).
- Resume builder (all sections), templates, preview, PDF export.
- Question bank tables and college or platform question entry.
- Daily test: generate, answer, score on the server, explanations.
- Progress dashboard: streak, score trend, weak topics.
- Privacy page: what data is used for recommendations and who can see it.
- Student dashboard summary.

**Security tasks**
- Validate and sanitise all resume text; escape on output.
- Never send correct answers before submission.
- Rate limit test submission.

**Exit criteria**
- A student can build and download a resume and take a daily test with saved progress.

### Phase 3: College Features (Weeks 7 to 9)

**Tasks**
- Student roster and approvals; department and year filters.
- Analytics: scores by department, year, and student.
- Courses and videos: pre-signed upload, scan status, signed streaming URLs, progress saving.
- Student learning pages.
- Library section for colleges: add, edit, hide books. **Done** (`/library` staff view).
- Library stock adjustments with reasons and a stock log. **Not built:** the copy count is edited on the book; there is no log table.
- Library CSV import with preview and commit; formula-injection protection. **Not built.**
- Library issue by Student ID, return, and reports (out of stock, low stock, overdue, most issued). Issue and return are **done** with row locks; report screens are **not built** (the desk shows the counts).
- Student library search with live stock status. **Done**, plus self-service borrow, return, holds, purchase requests, digital resources and loan history (added after this plan).

> **Status (13 December 2026):** the college side of Phase 3 is built for the roster, verifications, analytics, video records, staff and library. Gaps: pre-signed video upload, scan job, signed streaming URLs, stock log, CSV import, library reports, announcements, and live data on the student learning screen.
- Announcements and staff accounts with permissions.

**Security tasks**
- File type, size, and content checks; malware scan job; private bucket.
- Signed URLs expire in minutes; URLs issued only after a college membership check.
- Library issue and return use database transactions with row locks.

**Exit criteria**
- A faculty member uploads a video and only students of that college can watch it.
- Library stock status is correct after issue and return.

### Phase 4: Jobs, Matching, and Applying (Weeks 10 to 12)

> **Status (13 December 2026):** the placement-cell slice is implemented on `/college/placements` and the `/api/v1/college/placements` routes: create, edit, close/reopen, search and filters, applicant list, status updates, mark placed, and the college placement overview. The match engine and the student job API are built too (`src/lib/student/jobs.ts`): ranked list with reasons, search and filters, save, apply, withdraw and "My applications". What remains: store scores for a nightly refresh instead of computing on each read, generate the resume PDF copy, and connect the `/jobs`, `/jobs/[id]` and `/applications` screens, which still show design data. This phase is in progress, not complete.

**Tasks**
- Placement cell: create, edit, close jobs and internships (employer name, domain, skills, minimum score, graduation year, location, work mode, deadline).
- Match engine: score each eligible job per student (domain 30%, skills 25%, performance 20%, progress 15%, eligibility and preferences 10%) and store reasons. **Currently computed on read**; moving it into a worker and a stored table is still to do.
- Triggers to recompute after a test, after resume or preference changes, when a job changes, and nightly. **Not needed yet** because scores are computed fresh on every read; they become necessary with a stored score.
- "Jobs for you" page: ranked list, match percentage, "Why you match", "improve to qualify" hints.
- Job search and filters: keyword, domain, type, location, work mode, deadline, minimum match.
- Save a job.
- Apply flow: choose resume, optional note, PDF copy saved, one application per job, withdraw.
- "My applications" page with status tracking.
- Placement cell applicants page with resume, score, and match percentage; status updates; mark placed.
- College placement overview.

**Security tasks**
- Eligibility and ownership enforced on the server for every apply, withdraw, and status change.
- Only the student's own college staff can see applications and scores.
- Exclude personal traits from the match engine; add a test that proves it.
- Rate limit search and apply endpoints.

**Exit criteria**
- A student sees ranked jobs with explanations, applies, and tracks the status changed by the placement cell.
- A student cannot apply to a job they are not eligible for, and cannot see another college's data.
- Match scores change after a new test result.

### Phase 5: Notifications, Hardening, and Launch (Weeks 13 to 14)

**Tasks**
- In-app notifications and email delivery with retries (application updates, new matched jobs, approvals).
- Complete the pre-launch checklist in `UniBridge_security.md`.
- Run OWASP ZAP and Semgrep; fix findings.
- Independent review of authentication and access control.
- Load test with k6 (login, jobs for you, search, apply, daily test, video URL).
- Accessibility pass; mobile layout pass.
- Backup and restore drill.
- Configure Cloudflare (WAF, DDoS rules, DNSSEC, HSTS) and monitoring alerts.
- Write privacy policy and terms; add data export and delete options.
- Staging rehearsal, then production deploy.

**Exit criteria**
- No open critical or high security issues.
- Performance targets in `UniBridge_Techspec.md` are met.
- Restore from backup tested successfully.

### Phase 3A: Meetings (added, not in the original plan)

Built on 13 December 2026: instant WebRTC rooms at `/meet` and `/meet/[code]`, create, join by code, presence polling, WebRTC signalling through the database, and host or staff end. Not built: a TURN relay for strict networks, and recording (deliberately excluded). See `Techspec.md` section 6.6.

## 4. Dependencies Between Phases

```mermaid
flowchart LR
  P0[0 Setup] --> P1[1 Accounts]
  P1 --> P2[2 Student]
  P1 --> P3[3 College]
  P2 --> P4[4 Jobs and matching]
  P3 --> P4
  P4 --> P5[5 Hardening and launch]
```

Phases 2 and 3 can run in parallel if there is more than one developer.

## 5. Definition of Done (every task)

- Code reviewed and merged through a pull request.
- Input validated and access control checked.
- Tests written and passing, including role and ownership tests.
- No new lint, type, or dependency-audit warnings.
- Docs updated if behaviour changed, and `UniBridge_Tracker.md` updated.

## 6. Risks to Watch

| Risk | Early warning | Response |
|------|---------------|----------|
| Scope grows | New "must have" items appear mid-phase | Move them to the next release in `UniBridge_Tracker.md` |
| Too few jobs posted | Students see empty matches | Onboard placement cells early; plan external job feeds |
| Matching feels unfair or confusing | Students ignore scores | Keep the breakdown visible; review weights with real data |
| Video cost or speed | Large files, slow playback | Lower limits, use a managed video service |
| Too few questions | Daily tests repeat | Let colleges add questions; start with fewer domains |
| Security fixes late | Many findings in Phase 5 | Run scans every phase, not only at the end |

## 7. After Launch

- Weekly dependency updates and monthly access-control review.
- Review audit logs and alerts weekly.
- Collect feedback from one pilot college and its students before wider rollout.
- Review the match weights with real application results.
- Plan v1.0 and later features from `UniBridge_PRD.md` section 11.
