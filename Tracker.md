# Project Tracker: UniBridge

| | |
|---|---|
| Started | (fill in) |
| Current phase | Phase 0 |
| Overall status | Not started |
| Last updated | (fill in) |

**Legend:** `[ ]` not started, `[~]` in progress, `[x]` done, `[!]` blocked

> Update this file whenever a task changes state. Keep notes short.

---

## 1. Progress Summary

| Phase | Name | Status | Planned | Actual |
|-------|------|--------|---------|--------|
| 0 | Setup and foundations | Not started | Week 1 | |
| 1 | Accounts and security core | Not started | Weeks 2-3 | |
| 2 | Student features | Not started | Weeks 4-6 | |
| 3 | College features | Not started | Weeks 7-9 | |
| 4 | Hiring | Not started | Weeks 10-12 | |
| 5 | Background verification and notifications | Not started | Weeks 13-14 | |
| 6 | Hardening, testing, launch | Not started | Weeks 15-16 | |

## 2. Task Checklist

### Phase 0: Setup and Foundations
- [ ] Repository and folder layout
- [ ] TypeScript, ESLint, Prettier, commit hooks
- [ ] PostgreSQL, Redis, Prisma, first migration
- [ ] Express app: health check, logging, error handler
- [ ] Next.js app: base layout
- [ ] GitHub Actions: lint, type-check, test, audit
- [ ] `.env.example`, secret scanning, Dependabot
- [ ] Helmet, CORS allow-list, body size limit, request ID

### Phase 1: Accounts and Security Core
- [ ] Core tables and migrations
- [ ] Student registration
- [ ] College registration
- [ ] Company registration
- [ ] Email verification
- [ ] College ID and Company ID issued on approval
- [ ] Registration forms with full details per role
- [ ] Login page: organisation ID + member ID + password
- [ ] Generic login errors and per-organisation rate limit
- [ ] Login, logout, Redis sessions
- [ ] CSRF protection
- [ ] Password reset
- [ ] Password strength and breached-password check
- [ ] Role middleware and ownership checks
- [ ] Platform admin approvals
- [ ] College approves students
- [ ] MFA (TOTP) for college, company, admin
- [ ] Login rate limits and lockout
- [ ] Audit log for sensitive actions
- [ ] Role dashboards (shells)
- [ ] Access-control tests for all routes so far

### Phase 2: Student Features
- [ ] Student profile and domain selection
- [ ] Resume builder: all sections
- [ ] Resume templates and preview
- [ ] Resume PDF export
- [ ] Resume visibility setting
- [ ] Question bank and question entry
- [ ] Daily test: generate, answer, score
- [ ] Progress dashboard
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
- [ ] Library: reports (out of stock, low stock, overdue, most issued)
- [ ] Student ID list upload (CSV)
- [ ] Library: issue and return (transactional)
- [ ] Library: student search and stock status
- [ ] Announcements
- [ ] Staff accounts and permissions

### Phase 4: Hiring
- [ ] Create, edit, close opportunities
- [ ] Student browse and filter
- [ ] Applications and status tracking
- [ ] Company profile
- [ ] Resume full-text search and filters
- [ ] Visibility enforced in query
- [ ] Resume view and download (logged)
- [ ] Shortlists and notes
- [ ] College placement tracking

### Phase 5: Background Verification and Notifications
- [ ] Verification request (company)
- [ ] Student consent screen
- [ ] College response screen
- [ ] Expiry job
- [ ] Audit trail for every status change
- [ ] In-app notifications
- [ ] Email notifications with retries
- [ ] Notification preferences

### Phase 6: Hardening, Testing, Launch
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
| Login identifiers (org ID + member ID) | [ ] | |
| CSV import protections | [ ] | |
| Access control (IDOR) tests | [ ] | |
| Backups and recovery | [ ] | |

## 4. Decisions Log

| Date | Decision | Reason |
|------|----------|--------|
| | Server-side sessions in Redis instead of JWT | Easy to revoke; fewer token risks |
| | PostgreSQL + Prisma | Strong relations; parameterised queries |
| | PDF generated with a library, not a headless browser | Avoids SSRF and heavy infrastructure |

## 5. Open Questions

| # | Question | Owner | Status |
|---|----------|-------|--------|
| 1 | Final product name | | Decided: UniBridge |
| 2 | Who writes the first question banks per domain? | | Open |
| 3 | Which fields can a background check include? | | Open |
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
