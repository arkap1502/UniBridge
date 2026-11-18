# Implementation Plan: UniBridge

| | |
|---|---|
| Version | 0.1 (Draft) |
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
| 1 | Accounts and security core | 2 weeks | Register, verify, login, roles, approvals |
| 2 | Student features | 3 weeks | Resume, daily tests, progress |
| 3 | College features | 3 weeks | Students, videos, library, analytics |
| 4 | Hiring | 3 weeks | Opportunities, applications, resume search |
| 5 | Background verification and notifications | 2 weeks | Company to college checks, notices |
| 6 | Hardening, testing, launch | 2 weeks | Security testing, load test, deployment |

Total: about 16 weeks.

## 3. Phase Details

### Phase 0: Setup and Foundations (Week 1)

**Tasks**
- Create the repository and folder layout from `UniBridge_Techspec.md`.
- Set up TypeScript, ESLint, Prettier, and commit hooks.
- Set up PostgreSQL, Redis, and Prisma; add the first migration (extensions, enums).
- Create the Express app with health check, structured logging, and error handler.
- Create the Next.js app with base layout and design tokens.
- Set up GitHub Actions: lint, type-check, test, `npm audit`.
- Add `.env.example`, secret scanning, and Dependabot.

**Security tasks**
- Add Helmet, CORS allow-list, body size limit, and request ID middleware.
- Add secret scanning to CI.

**Exit criteria**
- `npm run dev` starts web, API, database, and Redis.
- CI passes on the main branch.

### Phase 1: Accounts and Security Core (Weeks 2 to 3)

**Tasks**
- Tables: users, email_tokens, colleges, departments, companies, staff, students, audit_logs.
- Registration for student, college, and company; email verification.
- Platform issues a unique College ID and Company ID when an organisation is approved; staff, recruiter, and student IDs are stored per organisation.
- Registration forms collect the full details listed in `UniBridge_README.md` (Login and IDs).
- Login page with role tabs: organisation ID + member ID + password; generic errors; "Forgot my ID" sent to the registered email.
- Login and logout with Redis sessions; CSRF tokens.
- Password reset; password strength and breached-password check.
- Role middleware and ownership checks.
- Platform admin approval screen (colleges, companies).
- College approves students.
- MFA (TOTP) for college, company, and admin.
- Role-based dashboards (empty shells).

**Security tasks**
- Argon2id hashing, login rate limits, account lockout, generic error messages.
- Session rotation on login; idle and absolute timeouts.
- Audit log entries for login, approval, and role changes.

**Exit criteria**
- All three roles can register, verify, get approved, and log in.
- Tests prove a student cannot open college or company routes, and users from one college cannot see another's data.

### Phase 2: Student Features (Weeks 4 to 6)

**Tasks**
- Student profile and domain selection.
- Resume builder (all sections), templates, preview, PDF export.
- Resume visibility setting.
- Question bank tables and admin or college question entry.
- Daily test: generate, answer, score on the server, explanations.
- Progress dashboard: streak, score trend, weak topics.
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
- Library section for colleges: add, edit, hide books; stock adjustments with reasons; stock log.
- Library CSV import with preview and commit; formula-injection protection.
- Library issue by Student ID, return, and reports (out of stock, low stock, overdue, most issued).
- Student library search with live stock status.
- Optional Student ID list upload (CSV) so students are linked automatically at registration.
- Announcements.
- Staff accounts and permissions.

**Security tasks**
- File type, size, and content checks; malware scan job; private bucket.
- Signed URLs expire in minutes; URLs issued only after a college membership check.
- Library issue and return use database transactions with row locks.

**Exit criteria**
- A faculty member uploads a video and only students of that college can watch it.
- Library stock status is correct after issue and return.

### Phase 4: Hiring (Weeks 10 to 12)

**Tasks**
- Opportunities: create, edit, close; browse and filter for students.
- Applications and status tracking.
- Company profile.
- Resume search: full-text index, filters, visibility rules, resume view and download.
- Shortlists and notes.
- Placement tracking for colleges.

**Security tasks**
- Enforce resume visibility in the database query itself.
- Rate limit resume search and downloads; alert on unusual download volume.
- Log every resume view and download.

**Exit criteria**
- A company finds a visible resume, shortlists the student, and the student can apply to its opening.
- A private resume never appears in search or direct access.

### Phase 5: Background Verification and Notifications (Weeks 13 to 14)

**Tasks**
- Verification request, student consent, college response, expiry job.
- In-app notifications and email delivery with retries.
- Notification preferences.

**Security tasks**
- Only the student's own college can see the request; only consented fields are returned.
- Full audit trail for every status change.

**Exit criteria**
- The full flow in `UniBridge_AppFlow.md` section 6 works, including rejection and expiry.

### Phase 6: Hardening, Testing, and Launch (Weeks 15 to 16)

**Tasks**
- Complete the pre-launch checklist in `UniBridge_security.md`.
- Run OWASP ZAP and Semgrep; fix findings.
- Independent review of authentication and access control.
- Load test with k6 (login, search, video URL, daily test).
- Accessibility pass; mobile layout pass.
- Backup and restore drill.
- Configure Cloudflare (WAF, DDoS rules, DNSSEC, HSTS) and monitoring alerts.
- Write privacy policy and terms; add data export and delete options.
- Staging rehearsal, then production deploy.

**Exit criteria**
- No open critical or high security issues.
- Performance targets in `UniBridge_Techspec.md` are met.
- Restore from backup tested successfully.

## 4. Dependencies Between Phases

```mermaid
flowchart LR
  P0[0 Setup] --> P1[1 Accounts]
  P1 --> P2[2 Student]
  P1 --> P3[3 College]
  P2 --> P4[4 Hiring]
  P3 --> P4
  P4 --> P5[5 Verification]
  P5 --> P6[6 Launch]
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
| Video cost or speed | Large files, slow playback | Lower limits, use a managed video service |
| Too few questions | Daily tests repeat | Let colleges add questions; start with fewer domains |
| Security fixes late | Many findings in Phase 6 | Run scans every phase, not only at the end |

## 7. After Launch

- Weekly dependency updates and monthly access-control review.
- Review audit logs and alerts weekly.
- Collect feedback from one pilot college and one pilot company before wider rollout.
- Plan v1.0 and later features from `UniBridge_PRD.md` section 11.
