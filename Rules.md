# Project Rules: UniBridge

| | |
|---|---|
| Version | 0.2 (Draft) |
| Applies to | Every developer, and any AI coding assistant working on this repository |
| Related docs | UniBridge_PRD.md, UniBridge_Techspec.md, UniBridge_Schema.md, UniBridge_security.md, UniBridge_Tracker.md |

These rules keep the code consistent, safe, and easy to maintain. If a rule must be broken, write the reason in the pull request.

---

## 1. Golden Rules

1. **Security first.** If a feature and `UniBridge_security.md` conflict, security wins.
2. **Never trust input.** Everything from the browser, files, URLs, and third parties is validated on the server.
3. **Check access on every request.** Login check, role check, and ownership check (same college, own record).
4. **Least privilege.** Users, database accounts, API keys, and storage buckets get only what they need.
5. **No secrets in code.** Not in the repo, not in logs, not in error messages.
6. **Keep it simple.** Prefer clear code over clever code.
7. **Docs and code agree.** If behaviour changes, update the matching doc in the same pull request.

## 2. Working With the Docs

| Need | Read first |
|------|-----------|
| What to build | `UniBridge_PRD.md` |
| How it is built | `UniBridge_Techspec.md` |
| Screens and flows | `UniBridge_AppFlow.md` |
| Tables and columns | `UniBridge_Schema.md` |
| Order of work | `UniBridge_Implementationplan.md` |
| Current status | `UniBridge_Tracker.md` |
| Safety requirements | `UniBridge_security.md` |

- Before starting a task, find it in `UniBridge_Tracker.md` and mark it in progress.
- After finishing, mark it done and note anything that changed.
- Do not invent endpoints, tables, or roles that are not in the docs. If something is missing, add it to the docs first (or ask), then build it.
- **Docs state what is true, not what is planned.** Every status block carries a date. Mark a screen **live** only when it reads real data; mark it **mock** while it uses `src/lib/app-data.ts` or `src/lib/deck-data.ts`. When a screen moves from mock to live, change its line in `Tracker.md` and in the page table of `AppFlow.md` in the same pull request.
- Keep three lists apart in every doc: **claimed** (planned requirements), **built** (what the code does), **needed** (the gap). A dated "Implementation status" block is the place for the last two.

## 3. Code Style

- Language: **TypeScript** with `strict` mode on. No `any` unless explained in a comment.
- Format with **Prettier**; lint with **ESLint** (including security rules). CI fails on warnings.
- Naming:
  - Files and folders: `kebab-case` (`resume-service.ts`).
  - Variables and functions: `camelCase`.
  - Types and classes: `PascalCase`.
  - Constants: `UPPER_SNAKE_CASE`.
  - Database tables and columns: `snake_case`, tables plural.
- One responsibility per function; keep functions short.
- Comments explain **why**, not what.
- No dead code, no commented-out blocks, no leftover `console.log`.

## 4. Backend Rules

- Layers: `routes` → `controller` → `service` → database. Controllers never contain business logic; services never read `req` or `res`.
- Every route has, in order: rate limit, authentication, role check, input validation (Zod), then the handler.
- Use **Prisma** or parameterised queries only. Never build SQL by joining strings.
- Return the standard error shape from `UniBridge_Techspec.md`. Never return stack traces, SQL errors, or internal paths.
- All list endpoints are paginated with a maximum page size.
- Use database transactions for anything that changes more than one row (library borrow, hold fulfilment and return, approvals, applications and status changes).
- Library stock: lock the book row with `SELECT ... FOR UPDATE` inside the transaction, and keep `available_copies` between 0 and `total_copies`. A double click must not return a book twice or take the last copy twice. Reject a borrow while the student has an overdue book.
- Meetings: a room is found by code **inside the caller's college**. Only presence and WebRTC signal rows are stored, and signal rows are pruned. Never store audio, video or a recording. The host or any staff member may end a room.
- Never use `eval`, `new Function`, or shell commands with user input. If a process must run, use `execFile` with a fixed program and an argument array.
- Do not make server-side requests to URLs supplied by users.
- Use UTC for stored times.

## 5. Frontend Rules

- Do not use `dangerouslySetInnerHTML`. If rich text is unavoidable, sanitise it with DOMPurify first and get review.
- Do not store tokens, personal data, or secrets in `localStorage`.
- Do not trust hidden fields or client-side checks; the server decides.
- Forms show clear errors and never reveal whether an email exists.
- Accessible by default: labels, keyboard use, colour contrast, alt text.
- Mobile first; test small screens.
- Keep third-party scripts to a minimum; each one must be approved and covered by the Content Security Policy.
- Do not present design-sample data as real. A page that shows `app-data` or `deck-data` must be listed as mock in the Tracker until it is connected.
- Meeting pages may ask for camera and microphone; other pages must not. The middleware controls the permission policy per path.

## 6. Database Rules

- Change the database only through migrations; never edit production by hand.
- Migrations must be backward compatible with the previous app version.
- Add indexes for filters and joins used by list and search pages.
- The application database user cannot drop tables, and cannot update or delete `audit_logs`.
- Store only the data we need. Do not log or store raw passwords, raw tokens, or full ID documents.

## 7. Git Workflow

- Branches: `main` (always deployable), `feat/<short-name>`, `fix/<short-name>`.
- Never commit directly to `main`.
- Commit messages: `type: short summary` (`feat: add job match breakdown`). Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `security`.
- Pull requests are small, have a description, link the `UniBridge_Tracker.md` task, and need one review.
- A pull request cannot merge unless CI passes: lint, type-check, tests, dependency audit, secret scan.
- Never commit `.env` files, keys, dumps, or real student data.

## 8. Testing Rules

- Every new endpoint needs tests for: success, validation failure, not logged in, wrong role, and another college's data.
- Bug fixes include a test that fails before the fix.
- Business-critical logic (match scoring, eligibility, stock counts, application status rules) needs unit tests.
- Use fake data in tests. Never copy production data into other environments.

## 9. Security Rules (Non-Negotiable)

- Follow `UniBridge_security.md`. The most important points:
  - Passwords use Argon2id. Sessions are `HttpOnly`, `Secure`, and rotate on login.
  - All state-changing requests are protected against CSRF.
  - File uploads are limited by type and size, stored in a private bucket with generated names, and scanned.
  - A resume leaves the student's own college only through an application the student chooses to send.
  - The match engine reads only learning and profile data; personal traits (gender, religion, caste, disability, etc.) are never used.
  - Every sensitive action (login, approval, resume download, application and status change, library hold or issue, meeting create and end) is written to the audit log.
- Add or update a dependency only after checking that it is maintained and needed. Pin versions; keep the lockfile committed.
- Report a suspected vulnerability privately, not in a public issue.

## 10. Privacy Rules

- Collect the minimum personal data.
- Students can see what data is used for job matching and who can see their resume.
- Offer data export and account deletion.
- Do not use student data for anything except what the student agreed to.
- Test and demo environments contain fake data only.

## 11. Rules for AI Coding Assistants

- Read the relevant docs before writing code; follow them exactly.
- Do not add features, libraries, or tables that are not in the docs without asking.
- Do not weaken a security control to make a test pass or to save time.
- Never place real keys, passwords, or tokens in code, examples, or commit messages; use placeholders.
- When unsure about a requirement, ask instead of guessing.
- After finishing a task, update `UniBridge_Tracker.md` and list the files you changed.
- Generated code is reviewed like any other code: it must pass lint, tests, and the security checklist.

## 12. Review Checklist (for every pull request)

- [ ] Input validated on the server
- [ ] Login, role, and ownership checks present
- [ ] No string-built SQL, no raw HTML injection, no shell commands with user input
- [ ] Errors do not leak internals
- [ ] Sensitive actions are audit logged
- [ ] Tests added, including access-control tests
- [ ] Docs and `UniBridge_Tracker.md` updated
- [ ] No secrets or real personal data in the change
