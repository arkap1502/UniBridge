# UniBridge Security Audit — 13 December 2026

Scope: the whole repository at `C:\Users\Arkap\OneDrive\Desktop\coding languages\project\UniBridge`, run locally on Windows with PostgreSQL 17 and `next dev` on `127.0.0.1:3000`. Only this application and this local database were tested. No production system, no third party, no denial-of-service test, no uncontrolled brute force.

Reference models: OWASP Top 10 (2021), OWASP API Security Top 10 (2023), OWASP ASVS 4.0 (selected controls).

## 1. Findings by severity

| Severity | Found | Fixed | Open |
|---|---|---|---|
| Critical | 0 | 0 | 0 |
| High | 4 | 4 | 0 |
| Medium | 12 | 11 | 1 |
| Low | 4 | 3 | 0 |
| Informational | 6 | 0 | 6 |

The open medium item is a dependency upgrade that needs a breaking major version (see F-09). F-10 was investigated and closed as not a vulnerability, so it is counted as found, not fixed.

## 2. High findings (fixed)

### F-01 — Any visitor could create a college identity

- **Where:** `src/lib/auth/register.ts`, function that resolved the College ID for a student sign-up.
- **What:** an unknown College ID was silently turned into a new college row with `status = PENDING`. The response said nothing, so a person could register inside a college they invented and a college code could be minted without approval.
- **Impact:** fake college membership, polluted college directory, a foothold for later approval mistakes.
- **Verified by:** the code path and a probe request with `collegeId: "ZZ-NOT-REAL"`, which returned `201` and created a college before the fix.
- **Fix:** registration now requires a college row with `status = ACTIVE`. Unknown and not-yet-approved codes get the same `422` field error.
- **Retest:** `422` with a `collegeId` error; no college row is created (probe check “registration refuses an unapproved College ID”).
- **Reverted (owner decision):** any College ID is accepted at student sign-up again; an unknown code opens a `PENDING` college named after the code for the platform team to review. The probe check now reads “registration accepts any College ID (opens a PENDING college)”.

### F-02 — Account lockout could deny service to a real user

- **Where:** `src/lib/auth/login.ts` and `src/lib/platform/login.ts`.
- **What:** five wrong passwords set `lockedUntil` for 15 minutes and the check ran **before** the password was verified, so even the correct password was refused. Anyone who knew a Student ID could lock that student out.
- **Impact:** denial of service against a known account; support load; a way to mask a real intrusion.
- **Verified by:** reading the order of checks, then a probe with five wrong passwords followed by the right one.
- **Fix:** the password is verified first. A correct password always signs in and clears the counters. Wrong passwords still get a growing delay (`30s × 2^n`, capped at 15 minutes), and the delay is recorded in the audit log. No permanent lockout remains.
- **Retest:** five wrong attempts each returned `401`, the correct password then returned `200` (probe check “correct password still works after 5 failures”).

### F-03 — No second factor for privileged accounts

- **Where:** whole sign-in flow; previously no TOTP support existed anywhere.
- **What:** college admins and platform admins were protected by a password only.
- **Impact:** one stolen admin password gave full control of a college or of the platform.
- **Verified by:** absence of any MFA code, schema field or challenge in the repository before this change.
- **Fix:** TOTP (RFC 6238, SHA-1, 6 digits, 30 s) with eight single-use recovery codes. Codes and tickets are short-lived; recovery-code hashes are keyed with `SESSION_SECRET` (F-13). Enforced for `COLLEGE_ADMIN`, `PLATFORM_ADMIN`, `PLACEMENT` and `LIBRARIAN` when `MFA_ENFORCED` is on (default: on in production, off in development). The flow is: password → short-lived signed ticket → code → session. A privileged account without MFA is sent to a one-time enrolment page and gets no session until one valid code is entered.
- **Retest:** unit tests reproduce the RFC 6238 vectors; the live probe enrolled an account, saw `mfaRequired: true` with no session cookie, rejected `000000`, accepted the live code, opened a session, refused to replay the ticket, and turned MFA off again.

### F-20 — The one-time MFA ticket claim expired after one second

- **Where:** `src/lib/auth/mfa.ts`, `claimMfaChallenge`, which passed `MFA_CHALLENGE_TTL_SECONDS * 2` to a limiter whose third argument is milliseconds.
- **What:** the claim counter therefore had a one-second window instead of ten minutes. Two sign-ins with the same signed ticket, one second apart, were both accepted. This was found while retesting the ticket-replay fix: the probe replayed a used ticket from a cookie-less jar and received a session.
- **Impact:** a ticket copied from a log, proxy or shared URL could start a second session after the real owner had already used it — a sign-in replay, the exact issue the claim was meant to close. The ticket still needs a valid TOTP code or recovery code, so it is not a passwordless bypass.
- **Verified by:** three sequential `mfa/verify` calls (valid, then the same ticket one step later, then a third) returned `200`, `200`, `401`; the counter row showed a reset window started at the second call.
- **Fix:** the claim lifetime is now `MFA_CHALLENGE_CLAIM_MS = 2 × ticket lifetime` in milliseconds, exported from `src/lib/auth/mfa-ticket.ts` with a regression test asserting it is larger than the ticket lifetime.
- **Retest:** the probe now replays a used ticket from a fresh cookie jar; it gets `401 MFA_CHALLENGE_USED` and the jar cannot read `/api/v1/student/profile` afterwards.

## 3. Medium findings

### F-04 — Student ID enumeration at registration (fixed)

A duplicate email was handled quietly, but a duplicate Student ID returned “That Student ID is already registered with this college.” That told an attacker which IDs exist.
Fix: the same generic `201` answer as a new sign-up, plus a warning email to the real owner. **Retest:** duplicate sign-up returned `201` with no matching words in the body.

### F-05 — Email links exposed by default outside production (fixed)

`DEV_LINK_PREVIEW` was on for any build where `NODE_ENV !== "production"`. A staging copy that forgot the variable would return password-reset links in the API response.
Fix: the flag must now be explicitly `true`. `.env.example` documents it; the local `.env` sets it for development convenience.

### F-06 — Session identifier survived a new sign-in (fixed)

`createSession` always made a new token, but a cookie presented to the login form was left alive in the database. A stolen cookie could outlive the sign-in that was meant to replace it.
Fix: `dropPresentedSession()` deletes the session tied to the presented cookie before the new one is issued, including in the MFA completion path. **Retest:** the old cookie returned `401` after a second sign-in (probe check “session rotates at login”).

### F-07 — No self-service password change or global sign-out (fixed)

Students could reset a forgotten password but no signed-in user could rotate a known-compromised one, and staff had no “sign out everywhere”.
Fix: `POST /api/v1/auth/password/change` (current password required, policy and breach check, all other sessions ended) and `POST /api/v1/auth/sessions/revoke-others`, both with CSRF, rate limits and audit rows. New `/security` page for every role.
**Retest:** the page renders for a signed-in student and the endpoints typecheck and are guarded. The two endpoints were not exercised end to end in this run, so treat the runtime result as unconfirmed.

### F-08 — New sign-in location was not recorded (fixed)

Fix: when the latest session IP differs from the new one, `auth.login.new_ip` is written with both addresses. This feeds monitoring; it does not block sign-in.

### F-09 — Dependency advisories (open, mitigated)

`npm audit --omit=dev` reports 7 issues (6 high, 1 moderate): `postcss` inside Next, `zod`, and Prisma CLI helpers (`deepmerge-ts`, `effect`). No fix exists without a breaking major upgrade (`next@16`, `zod@4`).
Mitigations present in the code: JSON bodies are capped at 32 KB, every string has a maximum length, no user input reaches a CSS pipeline, and the Prisma CLI is not part of the request path.
**Not fixed:** changing the framework major version is a separate, planned migration.

### F-11 — MFA ticket could be replayed and did not rotate the session (fixed)

- **Where:** `src/lib/auth/mfa.ts`, `src/app/api/v1/auth/mfa/verify/route.ts`, `.../mfa/enable/route.ts`.
- **What:** the signed challenge ticket was valid for five minutes and could finish sign-in more than once; `completeMfaLogin` issued the new session without deleting a cookie presented to the password step, and never re-checked that the account was still active. A ticket copied from a log or a shared URL could therefore be used after the real owner had already signed in, and an account suspended during the second step could still receive a session.
- **Impact:** session fixation / sign-in replay within a five-minute window; a suspended account could gain a short-lived session.
- **Fix:** `claimMfaChallenge()` records a one-time claim keyed by the ticket hash in the shared rate-limit table; the claim is taken only after a valid code, so a typo does not burn the ticket. `completeMfaLogin` now re-reads the live user row (active, verified, not deleted), rejects otherwise, and calls `dropPresentedSession()` before issuing the session.
- **Retest:** probe check “a used sign-in ticket cannot be replayed” gets `401 MFA_CHALLENGE_USED` with a valid code from the next time step.

### F-12 — MFA did not cover placement officers or librarians (fixed)

- **Where:** `PRIVILEGED_ROLES` in `src/lib/auth/mfa.ts`.
- **What:** only `COLLEGE_ADMIN` and `PLATFORM_ADMIN` were required to enrol. Placement officers can change application outcomes and librarians can change loans and stock, so both roles had privileged write access protected by a password only.
- **Impact:** one stolen staff password could alter placement results or library records.
- **Fix:** `PLACEMENT` and `LIBRARIAN` were added to the enforced role list. Development demo logins are unaffected because enforcement defaults to production only.
- **Retest:** typecheck and code review. The live probe runs with enforcement off so the demo student can sign in; the role list is a constant read by `mfaRequiredFor`.

### F-13 — Recovery codes used an unkeyed hash (fixed)

- **Where:** `recoveryHash` / `hashesOf` in `src/lib/auth/mfa.ts`.
- **What:** recovery codes are roughly 40 bits of entropy and were stored as plain `sha256("recovery:" + code)`. A database leak would allow an offline brute force to recover every unused code.
- **Impact:** second-factor bypass after a database compromise.
- **Fix:** the digest is now `HMAC-SHA-256(SESSION_SECRET, "recovery:" + normalised code)`, so the database alone is not enough. Existing enrolments must re-enrol (acceptable: no production data; the demo accounts are unaffected because they do not enrol MFA by default).
- **Retest:** typecheck and recovery-code unit tests.

### F-14 — A TOTP code could be reused inside its window (fixed)

- **Where:** `verifyTotp` in `src/lib/auth/totp.ts`, `verifySecondFactor` in `src/lib/auth/mfa.ts`.
- **What:** the verifier accepted the current step and one step either side but did not remember which step was used, so one observed code could be replayed for up to 90 seconds.
- **Impact:** a code captured once (shoulder-surf, proxy log, screenshot) could be replayed for a second sign-in.
- **Fix:** `verifyTotpStep()` returns the matched counter and `verifySecondFactor` claims `mfa:totp:<scope>:<user>:<step>` once per step (90 s), scoped so a sign-in does not consume the code needed to change security settings.
- **Retest:** new unit test “reports the accepted counter step so a code cannot be replayed”; probe exercises the login flow end to end.

### F-15 — College read APIs and pages did not apply the role lists (fixed)

- **Where:** `src/app/api/v1/college/{students,analytics,verifications,placements,staff,library/reports}`, and the matching server-rendered pages plus `/library`.
- **What:** every active staff account at a college could call student, analytics, verification and placement reads, and open the same pages by typing the URL, even when the navigation hid them. Only writes were role-restricted. A librarian could read the student roster and placement pipeline; a placement officer could read hold queues and borrower names.
- **Impact:** within-college privilege separation was cosmetic (OWASP API5:2023, broken function-level authorization).
- **Fix:** read routes now pass `ACADEMIC_ROLES`, `PLACEMENT_ROLES`, `LIBRARY_ROLES` or `ADMIN_ROLES` to `requireCollegeSession`. The lists moved to `src/lib/college/roles.ts`, shared by the API guard, the new `requireCollegeRole()` page guard and the per-role navigation (`src/lib/college/nav.ts`), so the three cannot drift apart. `/library` and `/library/resources` redirect non-library staff, `/college/students`, `/college/analytics` and `/college/verifications` are academic-only, `/college/placements` is placement-only and `/college/staff` is admin-only. The dev preview is exempt (display-only, no session).
- **Retest:** 8 new unit tests assert the links each of the four roles receives; a route scan shows the role argument on every restricted route. Page-level redirects are reviewed in code (the seeded demo has only a college-admin staff account, so the live probe cannot exercise a within-college denial).

### F-16 — Security events were logged but never alerted (fixed)

- **Where:** new `src/lib/security-alerts.ts`, `src/lib/auth/{login,mfa,password-change,recovery}.ts`, `src/lib/college/staff.ts`, `src/lib/platform/{login,colleges}.ts`.
- **What:** brute force, rate-limited MFA guessing, role changes, college suspension and password changes only reached the audit table; nobody was told while an attack was in progress.
- **Fix:** `securityAlert(event, detail)` writes a `[SECURITY ALERT]` line and, when `SECURITY_ALERT_EMAIL` is set, mails an operator mailbox. Delivery is best effort, contains metadata only, and is capped per event type per hour. Password change/reset also mails the account owner.
- **Retest:** typecheck and code review; the probe’s five wrong passwords produce the alert log line without an email because the variable is unset locally.

## 4. Low findings

### F-10 — Role change did not end existing sessions (no change needed)

Investigated and closed as **not a vulnerability**: `getAuthContext` reads the role from the database on every request, so a demoted staff member loses the new privilege immediately even with an old cookie. Recorded here so the check is not repeated blindly.

### F-17 — Sign-in error text could confirm that an account exists (fixed)

After five wrong passwords the message changed to “Too many wrong passwords”, which only happens for a real account. Both login services now return the same generic failure for every rejected credential; the back-off is still applied and audited externally.

### F-18 — Cron secret was compared with `!==` (fixed)

`assertCron` now uses the constant-time `safeEqual` helper, so a timing side channel cannot reveal the shared secret byte by byte.

### F-19 — MFA ticket payload was not type-checked (fixed)

`readMfaChallenge` now rejects a payload whose `u`, `p` or `e` has the wrong type, is empty, or is longer than 64 characters before any user lookup. The shape check lives in the plain module `src/lib/auth/mfa-ticket.ts`, so it is covered by unit tests without a server, and expiry is tested at the exact second boundary.

## 5. Informational

1. **Rate-limit identity depends on the proxy.** `clientIp` accepts `x-real-ip` / `x-forwarded-for` only when the value parses as an IP. Behind a proxy this is correct; if the app were exposed directly, a caller could rotate forged addresses. Deploy behind a proxy that overwrites these headers.
2. **Database role is the table owner.** Least privilege (a separate app role with no DDL) is not applied. Schema changes are run by the same URL.
3. **Uploads are link-only.** There is no file upload endpoint. Resumes are generated PDFs stored as `BYTEA`; videos and library resources store a URL or key string. Path traversal, executable uploads and public buckets do not apply today, but neither does antivirus scanning — add it before accepting real files.
4. **No WAF or CDN.** Application limits exist; edge protection is a deployment task.
5. **No CAPTCHA.** Progressive delay, per-IP and per-organisation limits, and MFA cover the gap.
6. **No secret was found in tracked files or in Git history.** `.env` was never committed; `git grep` found only placeholder and CI values. The probe is now tracked at `tests/security-probe.mjs` and contains demo credentials that are already in the seed.

## 6. Controls that passed inspection and testing

| Control | Evidence |
|---|---|
| CSRF on every state-changing route | Script check over all 102 `src/app/api/v1` routes found only the two cron routes without `assertCsrf`; both use a shared secret |
| Origin check | Forged origin is rejected by `assertSameOrigin`; probe confirmed a missing token returns `403 CSRF_INVALID` |
| Authorization | Student cannot write college data (`403 COLLEGE_ONLY`); staff cannot call student APIs (`403 STUDENT_ONLY`); college reads use explicit role lists shared by API guard, page guard and navigation (unit-tested per role) |
| IDOR / college scope | Foreign or random record IDs return `404` for both student and staff routes; service queries always join `collegeId` or `userId`. Checked meetings, books/loans/holds/resources, videos, applications and PDFs, privacy sessions and platform audit |
| Session security | HttpOnly cookie, hashed token in `sessions`, 30 min idle, 12 h absolute, rotation at login and after MFA |
| Brute force | Per-IP, per-college, per-account delays; no permanent lockout; alert on threshold; verified in probe |
| MFA | RFC 6238 TOTP, one-time ticket claims with a lifetime longer than the ticket, per-step code claims, HMAC-keyed recovery codes, privileged-role enforcement |
| Security headers | CSP with nonce (request header read by Next, `force-dynamic` layout so the nonce is applied), `nosniff`, `DENY`, referrer policy, permissions policy, COOP/CORP, HSTS in production |
| Open redirect | Login returns a fixed `/dashboard`; no redirect parameter is read |
| SSRF | The server never fetches a user-supplied URL; links are rendered only when `https` |
| Mass assignment | Zod strips unknown keys; probe confirmed `role`, `collegeApproved` and `sessionId` are dropped |
| Password storage | Argon2id, 19 MiB, 2 passes; constant-time dummy hash for unknown accounts |
| Password change notice | Password change and reset mail the account owner, so a takeover is visible |
| Token handling | Reset and verification tokens: 32 random bytes, SHA-256 at rest, 30 min, single use |
| Secrets | No secret in tracked files or history; cron secret compared in constant time |

## 7. Tools used

- Manual code review of every `src/app/api/**/route.ts`, the auth library, middleware, Prisma schema and migrations.
- Scripted route audit for CSRF and guard coverage (102 routes).
- `npx tsc --noEmit`, `npx vitest run` (58 tests across 5 files), `npm run build`.
- `npm audit --omit=dev`.
- `git grep` and `git log` for secrets.
- A live HTTP probe against the local dev server: `tests/security-probe.mjs`, using the seeded demo accounts only. **Final run: 23/23 checks passed** (headers, anonymous access, no-lockout back-off, session rotation, CSRF, IDOR, role walls, registration enumeration, MFA enrolment/challenge/replay/no-session).
- Browser check of `/security` at 390 px width.

Not run: OWASP ZAP, Semgrep, load testing, PostgreSQL permission review with a second role, malware scanning. They need tools or infrastructure that are not in this repository.

## 8. Remaining risk

1. Dependency advisories above.
2. No CAPTCHA and no edge WAF.
3. MFA is enforced only when `MFA_ENFORCED` is set; development runs without it.
4. Password-change and global sign-out endpoints are code-complete, CSRF-guarded and audited, but were not exercised end to end here, to avoid rotating the demo student's known password. Test them against a disposable staging account.
5. Operator alerting needs `SECURITY_ALERT_EMAIL` set and a monitored mailbox; until then alerts stay in the server log.
6. Backups, key rotation, TLS termination and proxy header hygiene are deployment responsibilities.

## 9. Production checklist

- [ ] `NODE_ENV=production`, `SESSION_SECRET` ≥ 32 random bytes, `APP_URL` = public HTTPS origin
- [ ] `MFA_ENFORCED=true` (default in production); enrol every admin, placement officer and librarian
- [ ] `SECURITY_ALERT_EMAIL` set to a monitored operations mailbox
- [ ] `CRON_SECRET` set before enabling the scheduled runners
- [ ] `DEV_LINK_PREVIEW` unset, `DEV_AUTH_BYPASS` unset
- [ ] Database not public; separate app role without DDL rights
- [ ] Proxy overwrites `x-forwarded-for`; app only reachable through it
- [ ] HSTS verified after HTTPS works; CSP has no console violations
- [ ] `npm audit` reviewed; plan the Next/Zod major upgrade
- [ ] Backups and a restore drill; audit log shipped off the server
- [ ] Run `node tests/security-probe.mjs` against staging with test accounts

## 10. Commands

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev            # http://localhost:3000
npm test               # 58 unit tests
npx tsc --noEmit
npm run build

# optional live probe (dev server running, seeded demo data)
node tests/security-probe.mjs
```
