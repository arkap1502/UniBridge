# Security Guide: UniBridge

| | |
|---|---|
| Version | 0.3 (Draft) |
| Purpose | How this website is protected against common web attacks |
| Related docs | UniBridge_Techspec.md, UniBridge_Schema.md, UniBridge_Rules.md, UniBridge_Tracker.md |

---

## 0. An Honest Starting Point

No website can be made **100% protected**. What we can do is make every attack in the list below **blocked or very hard**, using several layers so that if one fails, another still stops the attack. This is called **defense in depth**.

Our approach:

1. **Prevent**: write code that cannot be exploited (validation, safe queries, safe output).
2. **Contain**: if something fails, limit the damage (least privilege, access checks, private storage).
3. **Detect**: log and alert on suspicious activity.
4. **Recover**: backups and an incident plan.
5. **Verify**: test regularly (scans, reviews, drills).

Because this platform holds student records, resumes, scores, and job applications, we also treat **broken access control** (one user reading another's data) as a top risk, even though it is not on your list. It is the most common serious web flaw.

> **Where the build stands (13 December 2026, after the security audit).** This document describes the target controls. The code samples below use Express and Helmet for illustration; the app is Next.js and sets the same headers in `src/middleware.ts`. Built and working: Argon2id, server-side sessions with a hashed token and rotation at login, CSRF double-submit plus origin check, progressive login delays that never lock a real user out, TOTP MFA with recovery codes, self-service password change that ends other sessions, generic errors, CSP with a nonce, `frame-ancestors 'none'`, `nosniff`, body size caps, Zod on every request, college-scoped queries, audit logging, and per-route limits. Not built: CAPTCHA, Redis, object storage and signed URLs, antivirus scanning, automated access-control tests in CI, edge WAF, backups. Read "not built" as a known gap, not as a silent one. See `docs/Security-Audit.md` for the findings, evidence and retests.

## 1. Core Principles

| Principle | Meaning here |
|-----------|--------------|
| Never trust input | Validate type, length, format, and allowed values on the server |
| Deny by default | A route is closed until a role is explicitly allowed |
| Least privilege | Database user, storage keys, and staff roles get the minimum access |
| Secure by default | Safe settings are the starting point, not an option |
| Fail safely | Errors show generic messages; internals go only to logs |
| Log everything sensitive | Login, approvals, resume downloads, applications and status changes |

## 2. Quick Map: Attack to Defence

| Attack | Main defences |
|--------|---------------|
| SQL injection | Prisma / parameterised queries, validation, least-privilege DB user |
| Cross-site scripting (XSS) | React output escaping, no raw HTML, CSP with nonces, HttpOnly cookies, DOMPurify |
| RCE / command injection | No shell commands with user input, no `eval`, sandboxed workers, dependency updates |
| File inclusion (LFI/RFI) | No user-controlled paths or imports, generated file names, object storage |
| Broken authentication | Argon2id, MFA, breached-password check, email verification, safe reset |
| Brute force / credential stuffing | Rate limits per IP and per account, lockout, MFA, CAPTCHA after failures |
| Session hijacking | Secure cookies, rotation, short timeouts, CSP, HTTPS only |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| DoS / DDoS | Cloudflare CDN and WAF, rate limits, size limits, timeouts, queues, autoscaling |
| Man-in-the-middle | HTTPS everywhere, HSTS, TLS 1.2+, secure cookies |
| DNS / ARP spoofing | DNSSEC, registrar lock, CAA records, HSTS, managed hosting network |
| CSRF | SameSite cookies, CSRF tokens, Origin check |
| Path traversal | Never build file paths from input; storage keys are random IDs |
| SSRF | No server fetching of user URLs; allow-list; block private IP ranges |
| XXE | No XML parsing of user data; if ever needed, disable external entities |
| Malware / ransomware | Upload type checks and virus scan, private storage, no execution, offline backups |
| Vulnerable components | Lockfile, `npm audit`, Dependabot, SCA scans, minimal dependencies |
| Broken access control (IDOR) | Ownership checks in every query, UUIDs, automated access tests |
| Unfair or manipulated job matching | Input allow-list (no personal traits), explainable scores, server-side eligibility checks, tests |
| Meeting room abuse | College-scoped room codes, session identity, per-user limits, no recording, host or staff can end |

## 3. Injection Attacks

### 3.1 SQL Injection (SQLi)

**Risk:** an attacker puts SQL into a form field to read or change the database or bypass login.

**Defences**
- Use **Prisma** query methods for all database access. They send values separately from the SQL text.
- If raw SQL is ever needed, use the tagged template (`$queryRaw`), which parameterises values. Never use `$queryRawUnsafe` or join strings.
- Validate every input with Zod before it reaches a query (type, length, allowed characters).
- Sort fields and column names come from a fixed allow-list, never from the request.
- The application database user has only `SELECT`, `INSERT`, `UPDATE`, `DELETE` on needed tables. No `DROP`, no superuser, and no `UPDATE` or `DELETE` on `audit_logs`. **Not in place yet:** development connects as the owner of every table, so this separation must be created with a migration and a second role before launch.

```ts
// Safe: values are parameters
const user = await prisma.user.findUnique({ where: { email } });

// Safe raw query (tagged template parameterises ${email})
const rows = await prisma.$queryRaw`SELECT id FROM users WHERE email = ${email}`;

// NEVER do this
// await prisma.$queryRawUnsafe(`SELECT * FROM users WHERE email = '${email}'`);
```

```ts
// Validation with Zod
const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});
```

### 3.2 Cross-Site Scripting (XSS)

**Risk:** malicious JavaScript runs in another user's browser (for example through a resume field or announcement) and steals sessions or actions.

**Defences**
- React escapes output by default. **Never** use `dangerouslySetInnerHTML` with user content.
- If rich text is required (for example announcements), sanitise on the server and again in the browser with **DOMPurify**, allowing only a short list of safe tags.
- **Content Security Policy (CSP)** with per-request nonces, no `unsafe-inline` and no `unsafe-eval` for scripts.
- Session cookies are `HttpOnly`, so scripts cannot read them.
- Validate links: only `https:` URLs are allowed in resume project links; `javascript:` is rejected.
- PDF resumes are generated from data, not from HTML.
- Output encoding in emails; no user HTML in emails.

```ts
// Example CSP with Helmet (nonce created per request)
app.use((req, res, next) => { res.locals.nonce = crypto.randomBytes(16).toString('base64'); next(); });
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "script-src": ["'self'", (req, res) => `'nonce-${res.locals.nonce}'`],
      "style-src": ["'self'", "'unsafe-inline'"],   // tighten later if possible
      "img-src": ["'self'", "data:", "https://cdn.example.com"],
      "media-src": ["'self'", "https://videos.example.com"],
      "connect-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
      "frame-ancestors": ["'none'"],
    },
  },
}));
```

### 3.3 Remote Code Execution (RCE) and Command Injection

**Risk:** an attacker makes the server run commands or code.

**Defences**
- The app **never** passes user input to a shell. Do not use `exec` with strings; if a program must run, use `execFile` with a fixed program path and an argument array.
- No `eval`, `new Function`, or dynamic `require` / `import` with user input.
- Do not use unsafe deserialisation; data is JSON validated by Zod.
- Uploaded files are never executed; they are stored as data in a private bucket.
- Run the API and worker as a **non-root** user in minimal containers, with a read-only file system where possible, dropped Linux capabilities, and no secrets in the image.
- Keep Node.js, the OS image, and dependencies updated (see section 8).

### 3.4 File Inclusion (LFI / RFI)

**Risk:** the server is tricked into reading or loading a local or remote file.

**Defences**
- No route or template loads a file path chosen by the user.
- Static files are served from one fixed folder by the framework; user uploads are in object storage, not on the app server.
- Remote includes are impossible: the app does not fetch and run remote code.

## 4. Authentication and Session Attacks

### 4.1 Broken Authentication

**Defences**
- Passwords hashed with **Argon2id**. Minimum length 10; check against common and breached passwords (Have I Been Pwned range API, which sends only a hash prefix).
- **Email verification** before first login.
- **MFA (TOTP)** with SHA-1, 6 digits and 30-second steps, plus eight single-use recovery codes stored as SHA-256 hashes. Enforced for `COLLEGE_ADMIN` and `PLATFORM_ADMIN` when `MFA_ENFORCED` is on (default in production, off in development). Anyone who turns it on is challenged at every sign-in; a forced enrolment gets no session until one valid code is entered.
- Password reset tokens: 32 random bytes, stored **hashed**, single use, expire in 30 minutes. After a reset, all sessions for that user are ended.
- **Login uses a college ID plus a personal ID plus a password** (College ID, then Student ID or Staff ID). These IDs are **identifiers, not secrets**: knowing a Student ID must never be enough to get in, and nothing is granted on the strength of an ID alone. The server resolves the college first, then looks up the user **inside that college**, so the same Student ID in two colleges never collides.
- Wrong College ID, wrong member ID, wrong password, locked account, and unapproved account all return the **same generic message** and take about the same time, so attackers cannot discover which IDs exist. The optional organisation-name lookup on the login page is rate limited and returns the same shape for unknown codes.
- Login and reset errors are **generic** ("Email or password is incorrect"); the reset page says "If the email exists, we sent a link."
- Colleges must be **approved** by the platform team before they can use the platform; students are approved by their college.
- Admin actions need a recent login (re-authentication) for sensitive changes.

```ts
import argon2 from 'argon2';
const hash = await argon2.hash(password, { type: argon2.argon2id });
const ok = await argon2.verify(storedHash, password);
```

### 4.2 Brute Force and Credential Stuffing

**Defences**
- Rate limits **per IP**, **per account**, and **per organisation ID** (to catch someone trying many Student IDs in one college) on login, register, password reset, and MFA endpoints.
- Repeated wrong passwords add a growing delay (30 s, then doubling, capped at 15 minutes). The password is checked first, so the correct password always signs in: this stops the lockout from becoming a denial of service against a known account.
- CAPTCHA (for example Cloudflare Turnstile) after several failures. **Not built.**
- MFA makes stolen passwords far less useful.
- Block known-breached passwords at registration and reset.
- Alert when many different accounts fail from one IP, or one account fails from many IPs.

```ts
import rateLimit from 'express-rate-limit';
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,                       // 5 attempts per 15 minutes per IP (plus a per-account counter in Redis)
  standardHeaders: true,
  legacyHeaders: false,
});
app.post('/api/v1/auth/login', loginLimiter, loginHandler);
```

### 4.3 Session Hijacking

**Defences**
- Session ID is a long random value; only its SHA-256 hash is stored, in the PostgreSQL `sessions` table. The browser holds only the cookie. Redis was the plan; it is not used.
- Cookie flags: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`), `__Host-` prefix, no `Domain` attribute. The current build uses `__Host-ub.sid` in production and `ub.sid` on local HTTP, where a `Secure` cookie would be dropped.
- **New session ID on login**: the cookie presented to the login form is deleted before the new session is created (`dropPresentedSession`), so a stolen cookie cannot outlive the sign-in. Roles are read from the database on every request, so a role change takes effect at once.
- Idle timeout 30 minutes; absolute timeout 12 hours. A password change or reset ends every session except the one that made the change; `POST /api/v1/auth/sessions/revoke-others` ends the rest from the `/security` page.
- HTTPS and HSTS everywhere, so tokens cannot be sniffed.
- XSS defences (section 3.2) stop script-based theft.
- Show users their active sessions and let them end any of them.

```ts
app.use(session({
  name: '__Host-sid',
  store: new RedisStore({ client: redis }),
  secret: process.env.SESSION_SECRET!,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 30 * 60 * 1000 },
}));
// On login: req.session.regenerate(...) before storing the user
```

### 4.4 Clickjacking

**Defences**
- `Content-Security-Policy: frame-ancestors 'none'` and `X-Frame-Options: DENY` on every response.
- Sensitive actions (delete, approve, withdraw an application, change an application status) need an explicit confirm step.

## 5. Traffic and Availability Attacks

### 5.1 DoS and DDoS

No single code change stops a large DDoS; it needs **edge protection plus app limits**.

**Defences**
- **Cloudflare** (or similar) in front: CDN caching, WAF, bot management, and DDoS protection. The origin server accepts traffic only from the CDN (firewall rule or authenticated origin pulls); the origin IP is not public.
- Per-route **rate limits** (login, job search, apply, upload-URL, daily test, resume download).
- Limits on request body size (for example 100 KB for JSON), upload size, page size (max 100), and search query length.
- **Timeouts** on requests, database queries, and outbound calls.
- Heavy work (email, reports, scans) runs in a **queue**, not in the request.
- Expensive endpoints (job search, analytics; "Jobs for you" is pre-computed) are cached or use pagination and indexed queries.
- Autoscaling and health checks on hosting; alert on traffic and error spikes.
- Videos are served from storage / CDN, not through the API server.

```ts
app.use(express.json({ limit: '100kb' }));
export const searchLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30 });
```

### 5.2 Man-in-the-Middle (MitM)

**Defences**
- **HTTPS only**: redirect HTTP to HTTPS; TLS 1.2 or higher with modern ciphers; free managed certificates with auto-renewal.
- **HSTS** with `max-age` of one year, `includeSubDomains`, and `preload` once stable.
- All cookies `Secure`. No mixed content (CSP `upgrade-insecure-requests`).
- Pre-signed storage URLs are HTTPS only.
- Internal traffic (API to database, Redis, storage) uses TLS on private networks.

```ts
app.use(helmet.hsts({ maxAge: 31536000, includeSubDomains: true, preload: true }));
```

### 5.3 DNS Spoofing and ARP Spoofing

**Defences**
- Enable **DNSSEC** at the domain provider and use a trusted DNS host (Cloudflare).
- **Registrar lock** and MFA on the domain registrar account; limited people have access.
- **CAA records** so only chosen certificate authorities can issue certificates.
- HSTS and HTTPS prevent a spoofed site from presenting a valid certificate for our domain.
- ARP spoofing is a local-network attack. On managed cloud hosting the provider isolates tenant networks; if we ever run our own servers, use switch port security, dynamic ARP inspection, private VLANs, and encrypted traffic between hosts.
- Staff use VPN or trusted networks for back-office or admin work and never on untrusted public Wi-Fi without VPN.

## 6. Application Logic and Data Exposure

### 6.1 Cross-Site Request Forgery (CSRF)

**Defences**
- Session cookie `SameSite=Lax` (or `Strict`).
- CSRF token required on all `POST`, `PUT`, `PATCH`, `DELETE` requests, sent in the `X-CSRF-Token` header (synchronizer token tied to the session).
- Check the `Origin` / `Referer` header against our allowed origins.
- State-changing actions are never `GET`.
- Strict CORS: only our front-end origin, with credentials allowed; no `*`.

```ts
app.use(cors({ origin: [process.env.APP_URL!], credentials: true }));
```

### 6.2 Directory / Path Traversal

**Defences**
- File names and storage keys are **generated by the server** (random UUID), never taken from the user's file name.
- The original file name is stored only as display text (escaped).
- If a path ever must be built from input, resolve it and confirm it stays inside the allowed base folder; reject `..`, absolute paths, and encoded variants.
- Files live in object storage with a private bucket, not on the server's disk.

```ts
const key = `videos/${collegeId}/${crypto.randomUUID()}.mp4`;   // not user-supplied
```

### 6.3 Server-Side Request Forgery (SSRF)

**Defences**
- The server does **not** fetch URLs supplied by users. Employer links and project links are stored as text and shown as links only.
- PDFs are generated with a library, not a headless browser that could load URLs.
- If a feature ever needs server-side fetching: allow-list of domains, `https` only, resolve DNS and **block private and link-local ranges** (127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16 including cloud metadata), no redirects, short timeout, size limit.
- Cloud metadata access hardened (for example IMDSv2 on AWS) and the app role has minimal permissions.

### 6.4 XML External Entity (XXE) Injection

**Defences**
- The platform does **not accept or parse XML** from users. Uploads are limited to PDF, MP4/WebM video, and common images.
- Office files (`.docx`, `.xlsx`) are not accepted in the MVP, since they contain XML.
- If XML parsing is added later: use a parser with **DTDs and external entities disabled**, and update the parser regularly.

### 6.5 Broken Access Control and IDOR (extra, high priority)

**Risk:** a user changes an ID in the URL and sees another student's or college's data.

**Defences**
- **Every query is scoped**: for example, `WHERE id = :id AND college_id = :sessionCollegeId`. The service layer never loads a record by ID alone.
- UUIDs instead of sequential IDs (this slows guessing but is **not** a substitute for checks).
- Deny by default: a route without a declared role list returns 403.
- A student's resume and scores are readable only by the student and staff of the same college; the check is inside the query, not after fetching.
- Job recommendations, saved jobs, and applications are returned only to the student they belong to, and applications also to placement staff of the same college.
- **Automated tests** for every endpoint: wrong role and other-college user must receive 403 or 404.
- Admin and sensitive actions are logged in `audit_logs`.

```ts
// Example: faculty can only read students of their own college
const student = await prisma.student.findFirst({
  where: { userId: studentId, collegeId: req.user.collegeId },
});
if (!student) return res.status(404).json({ error: { code: 'NOT_FOUND' } });
```

### 6.6 CSV Import (Library and Student ID List)

**Risk:** a bad file can crash the importer, fill the database with junk, or carry spreadsheet formulas that run when someone later opens an export.

**Defences**
- **CSV only** (not Excel files, which contain XML). Maximum 2 MB and 2,000 rows; the upload is rejected if larger.
- Parse on the server with a streaming CSV parser; validate every cell with Zod (type, length, allowed characters).
- **Two steps:** *preview* saves nothing and shows errors; *commit* saves only valid rows inside one transaction.
- **Formula injection:** any cell starting with `=`, `+`, `-`, `@`, tab, or carriage return is prefixed with a single quote (or rejected) so it cannot execute as a formula in Excel or Sheets later.
- Only the librarian or college admin of that college can import, and every row is saved with that college's ID taken from the session, never from the file.
- Imports are rate limited, logged in `audit_logs` and `book_stock_log`, and the original file is not kept. These rules apply when import is built; today no import route exists, so no file is accepted at all.

### 6.7 Library Changes and Stock Integrity

- Only `LIBRARIAN` and `COLLEGE_ADMIN` roles of the **same college** can add, edit, hide, or change a book; students have read-only access to the catalogue.
- Stock changes and borrow/return run in a **database transaction with a row lock** so two people cannot push the count below zero or above the total. This is built.
- Every change is written to `audit_logs` with the actor and the book id. **Not built:** the `book_stock_log` table and the change-with-a-reason step. A missing log means a copy count change is not explained; treat this as a gap before launch.
- The Student ID typed when issuing a book is searched **inside the librarian's college only** (by roll number).

### 6.7a Library Self-Service (holds, returns, requests, resources)

- A student can only borrow from their own college: every book lookup includes `college_id` from the session.
- Borrow and return lock the book row inside a transaction and keep `available_copies` between 0 and `total_copies`, so two clicks cannot take the last copy twice or add a copy twice.
- A student holds at most 4 books and 4 open holds, and cannot borrow while a book is overdue.
- A hold is only accepted when no copy is free; fulfilling it issues the book through the same locked path.
- A purchase request is scoped to the student's college; only `LIBRARIAN` and `COLLEGE_ADMIN` can decide it, and the student is notified.
- Digital resources are scoped by college. `storage_key` stays on the server; the UI shows a link only when the key is already a public `https` URL. A private key is never sent to the browser.
- Due reminders are one per loan per day, so a staff click cannot spam a student.
- Every borrow, return, hold, request decision and resource change is written to the audit log.

### 6.8 Job Matching and Applying

**Risk:** a student applies to jobs they should not see, one college reads another's applications, scores are manipulated, or the matching engine uses data it should not.

**Defences**
- **Eligibility is checked on the server** for every apply (same college, job open, deadline not passed, graduation year); the browser's match percentage is never trusted.
- One application per student and job (database unique key); apply and withdraw run in a transaction.
- Only `PLACEMENT` and `COLLEGE_ADMIN` staff of the **posting college** can create or edit jobs, see applicants, or change a status.
- The match engine reads an **allow-list of fields** (domain, skills, test scores, progress, graduation year, location and work-mode preferences). A unit test fails if any other field, such as gender, religion, caste, or disability, is read.
- Scores are computed by the worker from server-side data; students cannot send or edit scores.
- The resume PDF copy is stored in the private bucket and opened only through short-lived signed URLs for the student and same-college placement staff.
- Job titles and descriptions are shown as plain text; `info_url` must be `https:` and is shown as a link only, never fetched by the server.
- Search and apply endpoints are rate limited; status changes and applications are written to `audit_logs`.

**Implemented placement controls (13 December 2026).**

- Every `/api/v1/college/*` placement route calls `requireCollegeSession`. Reads use the `collegeRead` limit; writes use `collegeWrite` and additionally require the `PLACEMENT` or `COLLEGE_ADMIN` role through `PLACEMENT_ROLES`. `FACULTY` and `LIBRARIAN` can view the board but cannot publish, close, or change a status.
- `POST`, `PATCH`, and the application update all call `assertCsrf` before the session check and parse the body with a Zod schema (`opportunitySchema`, `opportunityUpdateSchema`, `applicationStatusSchema`). JSON bodies are size-capped by the shared request helper.
- The college id comes from `requireCollegeSession`, never from the request. `updateDrive`, `listApplicants`, and `setApplicationStatus` all use `findFirst({ id, collegeId })`-style scoping, so another college's id returns 404.
- A staff member cannot move a `WITHDRAWN` application; the service returns 409 `APPLICATION_WITHDRAWN`.
- Publishing writes `college.placement.created`, editing or closing writes `college.placement.updated`, and a status change writes `college.application.status_changed`, each with the actor and target id. Status changes also create the student's in-app notification in the same request.
- The board only counts a drive as open when `is_open` is true and `apply_by` is null or today or later, so an expired drive cannot inflate the placement statistics.

### 6.9 Meetings

**Risk:** a stranger joins a call, a room code leaks across colleges, or the server is forced to store or relay media.

**Defences in place**
- Any signed-in account at an **approved college** may create a room. Identity always comes from the session, never from the request.
- A room is looked up by code **inside the caller's college**, so a code from another college returns 404.
- Presence and WebRTC signal rows are the only meeting data stored. Signal rows are addressed to one participant and deleted after two minutes. No audio, video, transcript or recording is stored or relayed.
- The room is capped at 20 present participants; a participant counts as present only for 25 seconds after their last poll.
- The host or any staff member may end the room; all later polls return 409.
- Per-user limits: 300 polls and 120 writes per minute.
- Camera and microphone are allowed **only** on `/meet/*`; every other path sends `camera=()`, `microphone=()`.
- Room creation and ending are written to the audit log.

**Gaps**
- No TURN relay, so peers behind strict NAT can fail to connect. Add one before relying on meetings outside a campus network.
- A room code is a bearer secret for that college. Do not post it publicly.

## 7. Malware and Ransomware

**Defences**
- **Uploads:** allow-list of types (`video/mp4`, `video/webm`, `application/pdf`, `image/png`, `image/jpeg`); check the real file signature (magic bytes), not just the extension or `Content-Type`; maximum size per type.
- **Scan** every upload with antivirus (for example ClamAV in the worker) before it becomes available. Status `PENDING` files are not served. Infected files are deleted and logged.
- Files stored in a **private bucket**, names randomised, served with `Content-Disposition` and `X-Content-Type-Options: nosniff`, via short-lived signed URLs.
- No upload is ever executed or served from the app's own origin as HTML.
- **Ransomware resilience:** least-privilege cloud keys; **versioned** and **immutable / offline** backups (3-2-1 rule: 3 copies, 2 media types, 1 off-site); backup credentials separate from production; regular restore drills.
- Staff laptops: disk encryption, updates, endpoint protection, and phishing awareness.
- Email links and attachments from the platform never include executable files.

## 8. Third-Party Components and Supply Chain

**Defences**
- Commit the **lockfile**; install with `npm ci`; pin versions.
- CI runs `npm audit` (fail on high or critical), plus **Dependabot** or **Renovate** for update pull requests.
- Use a software composition analysis scan (for example Snyk, OSV-Scanner, or GitHub dependency review).
- Add a dependency only if it is needed, maintained, and widely used. Review install scripts.
- Prefer versions that have been public for a few weeks over brand-new releases.
- Keep frameworks, Node.js, the OS image, and database patched; schedule monthly updates and urgent fixes for critical issues.
- Third-party scripts in the browser are minimised and covered by CSP; use Subresource Integrity (SRI) when loading from a CDN.
- Secret scanning on every commit and pull request.

## 9. Security Headers

| Header | Value |
|--------|-------|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` |
| `Content-Security-Policy` | See section 3.2 |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | Disable camera, microphone, geolocation unless needed |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cache-Control` | `no-store` on pages and API responses with personal data |

`helmet` sets most of these. Remove the `X-Powered-By` header.

## 10. Data Protection and Privacy

- **In transit:** HTTPS / TLS everywhere.
- **At rest:** database and storage encryption turned on; MFA secrets and any sensitive tokens encrypted with a key kept in the secrets manager.
- **Minimum data:** do not collect government ID numbers or other data we do not need.
- **Sharing:** a resume leaves the student's own college only through an application the student chooses to send; a PDF copy is saved with that application.
- **Matching data:** the match engine uses only learning and profile data (domain, skills, scores, progress, graduation year, location and work-mode preferences). Gender, religion, caste, disability, and other personal traits are never used. Students can see what is used on their Privacy page.
- **Retention:** expired tokens, old sessions, and expired upload records are deleted on a schedule.
- **Student rights:** data export and account deletion.
- **Logs:** no passwords, tokens, full resumes, or full IDs in logs.
- Review applicable data-protection law (for India, the Digital Personal Data Protection Act, 2023) with a legal adviser before launch.

## 11. Secrets and Configuration

- Secrets live in the hosting secret manager, not in the repository or the container image.
- Separate keys for development, staging, and production; rotate on a schedule and after any suspected leak.
- Cloud keys follow least privilege (for example, the API can only write to the video bucket, not delete other buckets).
- Production access requires MFA and is limited to named people; access is reviewed every quarter.
- Debug mode and verbose errors are **off** in production.

## 12. Logging, Monitoring, and Alerts

**Always log (with user ID, role, IP, time, request ID):**
login success and failure, logout, MFA events, password reset, approvals and rejections, role changes, resume downloads, video upload, applications and status changes, and admin actions.

**Alert on:**
- Many failed logins or one IP hitting many accounts
- A staff account downloading unusually many resumes or applicant lists
- A spike of 4xx or 5xx errors
- New admin account or role change
- Antivirus detection on an upload
- Traffic spikes

Logs are shipped off the server, kept for at least 90 days, and cannot be edited by the application.

## 13. Security Testing

| Test | Tool | When |
|------|------|------|
| Static code analysis | Semgrep, ESLint security plugins | Every pull request |
| Dependency audit | `npm audit`, Dependabot, OSV-Scanner | Every pull request, weekly |
| Secret scan | Gitleaks or GitHub secret scanning | Every commit |
| Dynamic scan | OWASP ZAP | Every phase on staging, and before launch |
| Access-control tests | Supertest / Playwright | Every pull request |
| Load / DoS rehearsal | k6 | Before launch |
| Manual review | Auth, sessions, uploads, apply and status-change flow | Before launch |
| Restore drill | Backup restore to a test environment | Before launch, then quarterly |

Test against the **OWASP Top 10** and the **OWASP ASVS** checklist. Only test systems you own or have written permission to test.

## 14. Incident Response (Short Plan)

1. **Detect and confirm** (alert, user report, or scan).
2. **Contain:** disable affected accounts, revoke sessions and keys, block IPs at the edge, switch the site to maintenance mode if needed.
3. **Investigate** using audit logs and request IDs.
4. **Fix** the root cause; deploy and verify.
5. **Notify** affected students, colleges, and authorities as required by law (for personal-data breaches, within the legally required time).
6. **Review** what happened and update this document and the tests.

Keep a contact list: tech lead, hosting support, domain registrar, legal adviser.

## 15. Pre-Launch Security Checklist

**Status on 13 December 2026:** validation, CSP, no shell, CSRF, scoped queries, generic errors, session rotation, MFA, password change and the audit log all have code and tests behind them. Access-control checks were run against a live server (see `docs/Security-Audit.md`); they are not yet in CI. Upload controls do not apply because there is no upload endpoint. Nothing in the infrastructure list is done. The checklist stays unchecked until each item is verified on the deployment.

**Application**
- [ ] All inputs validated with Zod; no string-built SQL
- [ ] No `dangerouslySetInnerHTML` with user data; CSP active with nonces
- [ ] No shell commands, `eval`, or dynamic imports using user input
- [ ] CSRF tokens on every state-changing request; strict CORS
- [ ] Every route has authentication, role, and ownership checks
- [ ] Login: organisation ID + member ID + password; identical generic errors; per-organisation rate limit
- [ ] Library and Student ID imports: CSV only, size and row limits, preview step, formula-injection protection
- [ ] Access-control tests pass for every endpoint
- [ ] Resume and application access limited to the student and same-college staff; sharing only on apply
- [ ] Match engine inputs are an allow-list; personal traits are never read (covered by a test)
- [ ] Uploads: type, size, signature check, antivirus, private bucket, signed URLs
- [ ] Generic error messages; no stack traces in production

**Accounts**
- [ ] Argon2id; breached-password check; email verification
- [ ] MFA for college and platform-team accounts
- [ ] Rate limits, lockout, and CAPTCHA on login and reset
- [ ] Session cookies `HttpOnly`, `Secure`, `SameSite`, rotated on login, short timeouts

**Infrastructure**
- [ ] HTTPS only; HSTS; TLS 1.2+
- [ ] Cloudflare WAF and DDoS protection on; origin locked to the CDN
- [ ] DNSSEC, registrar lock, CAA records
- [ ] Containers run as non-root; firewall allows only required ports
- [ ] Database not public; least-privilege DB user; audit log is append-only
- [ ] Secrets in secret manager; production debug off

**Process**
- [ ] `npm audit` clean (no high or critical); Dependabot enabled
- [ ] Semgrep and OWASP ZAP findings fixed
- [ ] Load test passed
- [ ] Backups run; restore drill passed
- [ ] Monitoring and alerts configured
- [ ] Privacy policy and terms published
- [ ] Incident response contacts ready

## 16. Ownership

| Task | Owner |
|------|-------|
| Keep this document current | Tech lead |
| Monthly dependency updates | Developers |
| Quarterly access review | Tech lead |
| Quarterly restore drill | Tech lead |
| Reviewing security-related pull requests | Two named reviewers |

## 2026-12-13 security notes

- Platform admin uses a separate login (`/api/v1/platform/auth/login`) with the same Argon2id, lockout, rate-limit and audit rules. Every platform route calls `requirePlatformSession`; the role check never runs in the browser. Suspending or rejecting a college also deletes its users' sessions.
- Application PDFs are stored as BYTEA and served only to the owning student or placement staff of the same college. Snapshots are immutable after apply.
- CSV import rejects cells starting with `=`, `+`, `-` or `@`, caps rows at 200 and file at 200 KB, and validates every cell before a transactional write.
- Stock changes lock the book row, keep `available <= total`, and write `book_stock_log` in the same transaction.

## 2026-12-13 job discovery security notes

- Every search and mutation is scoped to the student's `collegeId`; company profiles only show that college's openings.
- Job reports are unique per student and opportunity, and rate-limited through the student write session. Report reasons are a fixed enum.
- External URLs are only rendered when they are plain `https://` links. Company descriptions are staff/seed data, not scraped.
- No protected personal trait is read by the match engine. `tests/job-search.test.ts` checks that extra trait fields do not change a score.
- Alert and preference writes need CSRF and a student write session; alerts are capped at 10 per student.

## 2026-12-13 career intelligence security notes

- Every career service reads the student id from the session. A roadmap or milestone lookup always joins `studentId`, so another student's plan returns 404.
- Roadmaps, milestones and readiness snapshots are private to the student. Placement staff cannot read another student's roadmap from any route.
- Matching and roadmap generation use only: domain, graduation year, resume skills/projects/certificates, test answers, lesson progress, saved preferences and chosen targets. No sensitive trait is stored or read; the UI states this.
- Milestone completion requires evidence text of at least 10 characters, checked on the server. The browser rule is only a convenience.
- Catalogue role slugs are validated against the catalogue before any write, so a client cannot insert an unknown role id.
- External URL rules are unchanged: only plain `https` links render. Feed rows without a valid https apply URL are dropped.
- Feed de-duplication is enforced by a unique `(source, external_id)` index. A role that belongs to another college is skipped, not moved.
- The internal runners require `CRON_SECRET` and stay closed with 503 when it is unset. A wrong or missing secret returns 401. Every run writes an audit row.
- Resource links are only stored after a manual check; the catalogue holds 29 links, all `https`. Two vendor pages (bot-blocked) were replaced with links that answered 200 during the check.
- Job report, apply and preference writes keep their existing rate limits. Career reads use the student read limit.
