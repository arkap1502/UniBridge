# Product Requirements Document (PRD): UniBridge

| | |
|---|---|
| Version | 0.3 (Draft) |
| Status | In development |
| Related docs | UniBridge_Techspec.md, UniBridge_AppFlow.md, UniBridge_Schema.md, UniBridge_Implementationplan.md, UniBridge_Tracker.md, UniBridge_Rules.md, UniBridge_security.md |

---

## 1. Purpose

UniBridge is a web platform that connects **students** and **colleges**. Students build resumes and improve their domain knowledge every day. Colleges track that improvement, teach online, run their library, and manage placements.

The platform **recommends and searches jobs and internships for each student** based on their progress, performance, and domain, and lets students **apply directly from the platform**.

Students and staff can also **meet by video call** inside a college, and the library works without a librarian counter: a student can borrow, hold, return and ask for a title.

## 2. Vision and Goals

**Vision:** every student, in any domain, can prepare, discover the jobs that fit them, and apply through one trusted platform.

| # | Goal | How we know it works |
|---|------|----------------------|
| G1 | Help students prepare continuously | Students complete daily practice and their scores improve over time |
| G2 | Give colleges visibility into student progress | Colleges use the progress dashboard weekly |
| G3 | Match students with jobs that fit them | Students open and apply to recommended jobs; applications to matched jobs convert better than unmatched ones |
| G4 | Make applying simple and trackable | Students apply in under a minute and can see every status change |
| G5 | Keep everyone's data safe | No critical security issues at launch (see UniBridge_security.md) |

## 3. Users and Roles

| Role | Description | Needs |
|------|-------------|-------|
| Student | Any student in any domain (IT, medical, teaching, commerce, engineering, arts, etc.) | Resume, daily practice, learning videos, library, matched jobs, applying |
| College Admin | Manages the college account and its users | Approve students, manage staff, see overall reports |
| Faculty | Teaching staff | Upload videos and notes, view their students' progress |
| Placement Officer | College placement cell | Post jobs and internships, manage applications, mark placements |
| Librarian | Manages library | Add books, update stock |

Each role has its own registration and login flow. New colleges are checked by the platform team before activation through a small internal back-office step (outside the public screens).

## 4. Scope

### Current build (13 December 2026)

The following is built and runs against the database: registration, login, sessions, password reset, rate limits, audit log, the college roster and verifications, analytics, videos, staff, the library (catalogue, holds, requests, resources, loans, reminders), the placement board, the student jobs API (list, detail, save, apply, withdraw, applications) and meetings.

Two gaps matter for planning:

- Several student screens still show design-sample data: dashboard, resume, daily test, progress, learn, jobs, applications, privacy toggles. The APIs behind them exist.
- Not built yet: college approval back-office, student CSV upload, MFA, resume PDF export, application PDF copy, video upload and scanning, library stock log and CSV import, library reports, email notifications for app and library events.

### In scope (MVP)

- Role-based registration, login, email verification, and platform approval for colleges
- Student resume builder with PDF export
- Domain selection and daily self-examination (quizzes) with progress tracking
- College video upload and student video viewing
- Library catalogue with in-stock / out-of-stock status and a college Library section for updates
- Student library self-service: borrow, return, hold a title that is out, ask the library to buy a title, loan history
- Digital library: notes, question papers and journals
- Instant video meetings for a college, opened from `/meet`
- Jobs and internships posted by the college placement cell
- **Smart job matching**: ranking by domain, skills, performance, progress, and eligibility, with a "Why you match" breakdown
- Job search and filters
- Apply from the platform, track applications, and receive notifications
- Notifications (in-app and email)

### Out of scope (for now)

- Employer accounts, employer logins, and employer resume search
- Background-check requests to colleges
- Live video classes and chat
- Payments and paid courses
- Native mobile apps
- AI resume review and mock interviews (planned for later)

## 5. User Stories

### Student
- As a student, I can register with my college and be confirmed by the college, so my profile is trusted.
- As a student, I can build and download my resume, so I can apply anywhere.
- As a student, I can pick my domain and take a short daily test, so I can improve every day.
- As a student, I can see my score history and weak topics, so I know what to study.
- As a student, I can watch videos my college uploaded, so I can learn my subjects.
- As a student, I can search the library and see if a book is in stock, so I do not make a wasted trip.
- As a student, I can borrow a copy from my browser, return it, and hold a title that is out, so I do not queue at a desk.
- As a student, I can ask the library to buy a title and read notes and question papers, so I have what I need for my course.
- As a student or staff member, I can open a video room and share its code, so we can talk without another tool.
- As a student, I can see jobs ranked by how well they fit my domain, skills, scores, and progress, so I do not waste time on poor matches.
- As a student, I can see why a job matches me and what to improve to qualify, so I know my next step.
- As a student, I can search and filter jobs by keyword, domain, type, location, work mode, and deadline.
- As a student, I can apply to a job from the platform with my resume and track its status.

### College (Admin, Faculty, Placement Officer, Librarian)
- As a college admin, I can approve students from my college.
- As a faculty member, I can upload videos and notes by subject.
- As a college, I can see student progress by department, year, or individual.
- As a placement officer, I can post jobs and internships with the skills, minimum score, and graduation year needed.
- As a placement officer, I can see who applied, update each application's status, and mark students as placed.
- As a librarian, I can add books, edit them, import many at once from a CSV file, update stock, and issue and return books from the Library section.
- As a user on the login page, I enter my College ID, my own ID, and my password, so the platform knows exactly who I am and where I belong.

## 6. Functional Requirements

Priority: **M** = Must (MVP), **S** = Should, **C** = Could.

### 6.1 Accounts and Access

| ID | Requirement | Priority |
|----|-------------|----------|
| AUTH-01 | Separate registration for Student and College | M |
| AUTH-02 | Email verification before first login | M |
| AUTH-03 | Login, logout, and "log out of all devices" | M |
| AUTH-04 | Password reset by emailed one-time link | M |
| AUTH-05 | Role-based access control on every page and API | M |
| AUTH-06 | New colleges are approved by the platform team before activation | M |
| AUTH-07 | College confirms each student (Student ID / college email) | M |
| AUTH-08 | Multi-factor authentication for college accounts | S |
| AUTH-09 | Login page asks for College ID, the user's own ID (Student ID or Staff ID), and password | M |
| AUTH-10 | Platform issues a unique College ID when a college is approved | M |
| AUTH-11 | College can upload a list of valid Student IDs (CSV); matching students are linked automatically | S |
| AUTH-12 | Registration collects the full details listed in UniBridge_README.md (Login and IDs) | M |

### 6.2 Student

| ID | Requirement | Priority |
|----|-------------|----------|
| STU-01 | Profile: personal details, College ID, Student ID, department, year, domain | M |
| STU-02 | Resume builder: education, skills, projects, experience, certificates | M |
| STU-03 | Resume templates and PDF download | M |
| STU-04 | Job preferences: location and work mode | S |
| STU-05 | Daily test for chosen domain; score saved | M |
| STU-06 | Progress dashboard: streak, score trend, weak topics | M |
| STU-07 | Video library from own college; resume watching where left off | M |
| STU-08 | Library search with stock status | M |
| STU-09 | Privacy page: see what data is used for recommendations and who can see the resume | M |

### 6.3 Smart Job Matching and Applying

| ID | Requirement | Priority |
|----|-------------|----------|
| JOB-01 | "Jobs for you" page ranks open jobs by match score | M |
| JOB-02 | Match score uses domain fit (30%), skills fit (25%), performance (20%), progress (15%), eligibility and preferences (10%) | M |
| JOB-03 | Each job shows a match percentage and a "Why you match" breakdown | M |
| JOB-04 | Jobs the student is not eligible for (graduation year, closed deadline) are hidden or clearly marked | M |
| JOB-05 | If a job needs a higher score, show how much the student should improve | S |
| JOB-06 | Recommendations refresh after each test, after resume changes, and nightly | M |
| JOB-07 | Search and filters: keyword, domain, type (job or internship), location, work mode, deadline, minimum match | M |
| JOB-08 | Save a job for later | S |
| JOB-09 | Apply from the platform: choose resume, optional note, one application per job | M |
| JOB-10 | A PDF copy of the resume is saved with the application | M |
| JOB-11 | "My applications" page with status: Applied, Shortlisted, Interview, Offered, Joined, Rejected, Withdrawn | M |
| JOB-12 | Student can withdraw an application | S |
| JOB-13 | Notification to the student on every status change; to the placement cell on every new application | M |
| JOB-14 | Personal traits (gender, religion, caste, etc.) are never used in matching | M |
| JOB-15 | External job feeds from official providers to widen the search | C |

> **Implementation status (13 December 2026):** JOB-01 to JOB-04, JOB-07 to JOB-12 and JOB-14 have API support: `/api/v1/student/jobs` lists open drives of the student's college with a match score and reasons, and `/api/v1/student/jobs/[id]/apply`, `/save` and `/api/v1/student/applications/[id]/withdraw` enforce eligibility. Scores are computed when the list is read, not nightly (JOB-06). The `/jobs`, `/jobs/[id]` and `/applications` pages still show design data, so a student cannot yet use these features in the browser. JOB-15 is out of scope for now.

### 6.4 College

| ID | Requirement | Priority |
|----|-------------|----------|
| COL-01 | Student roster: approve, reject, remove | M |
| COL-02 | Progress analytics by department, year, student | M |
| COL-03 | Upload videos and notes, organise by subject and course | M |
| COL-04 | Announcements to students | S |
| COL-05 | Manage staff accounts and their permissions | S |
| COL-06 | Placement overview: open drives, applications, students placed | M |

### 6.4.1 Placement Cell (Jobs)

| ID | Requirement | Priority |
|----|-------------|----------|
| PLC-01 | Post a job or internship: employer name, title, description, domain, required skills, minimum score, graduation year, location, work mode, deadline | M |
| PLC-02 | Edit, close, or hide an opening | M |
| PLC-03 | See applicants with their resume, score, and match percentage | M |
| PLC-04 | Update application status; the student is notified | M |
| PLC-05 | Mark a student as placed | M |
| PLC-06 | Bulk import of openings from CSV with preview | C |

> **Implementation status (13 December 2026):** PLC-01 to PLC-05 are live on `/college/placements`. The board lists real drives, supports search and open/closed filters, publishes a drive, closes and reopens it, opens an applicant drawer, updates each application's status, and marks a student placed. PLC-06 (CSV import) is not built. The screens and API rules are documented in `docs/placements.md`.

### 6.4.2 College Library Management

**Live screens:** `/library` (staff view: stock, holds, requests, add a title, reminders), `/library/resources` (digital resources, staff and student), `/library/loans` (student loan history).


| ID | Requirement | Priority |
|----|-------------|----------|
| LIB-01 | Dedicated Library section in the college dashboard, available to librarian and college admin only | M |
| LIB-02 | Add a book: title, author, ISBN, publisher, edition, language, category, shelf location, copies | M |
| LIB-03 | Edit book details; remove a book (hidden, not erased) | M |
| LIB-04 | Update stock: add copies, or reduce copies for lost, damaged, or correction, with a reason | M |
| LIB-05 | Bulk import of books from a CSV file, with a preview and error list before saving | S |
| LIB-06 | Issue a book to a student by Student ID with a due date; mark returned | M |
| LIB-07 | Reports: out of stock, low stock, overdue, most issued | S |
| LIB-08 | History log of every stock change and who made it | M |
| LIB-09 | Students see updated stock status immediately (In stock with copies, or Out of stock) | M |
| LIB-10 | A student can borrow an in-stock copy and return it, up to 4 books at a time, with a 14-day due date | M |
| LIB-11 | A student can hold a title when every copy is out; the desk marks it ready, fulfils or cancels it | M |
| LIB-12 | A student can ask the library to buy a title; the desk approves or rejects it and the student is notified | S |
| LIB-13 | Digital resources: notes, question papers and journals with subject and semester filters | S |
| LIB-14 | The desk can send one due or overdue reminder per loan per day | S |
| LIB-15 | Stock log of every change, and CSV import with a preview | S |

> **Implementation status (13 December 2026):** LIB-01 to LIB-04 and LIB-07 to LIB-14 work, with a live staff view and a live student view on `/library`. Three parts differ from this table. Stock is set by editing a book's copy count; there is no separate change-with-reason step and no `book_stock_log` table (LIB-04, LIB-08 partly). CSV import (LIB-05) and the report screens (LIB-07) are not built. Holds, purchase requests, reminders, digital resources and the student loan history are additions made after this table was written. Library stats and the hold and request queues are live; the student catalogue is live too.

### 6.4.3 Meetings

| ID | Requirement | Priority |
|----|-------------|----------|
| MTG-01 | Any active account at an approved college can create a video room and get a shareable code | M |
| MTG-02 | Anyone at the same college with the code can join; the room holds up to 20 people | M |
| MTG-03 | Audio and video go peer to peer between browsers; the server carries only connection signals | M |
| MTG-04 | The host or any staff member can end the room for everyone | M |
| MTG-05 | A room list shows recent rooms and who is present | S |
| MTG-06 | Rooms work through strict firewalls (TURN server) | S |
| MTG-07 | No recording | M |

> **Implementation status (13 December 2026):** MTG-01 to MTG-05 and MTG-07 are built (`/meet`, `/meet/[code]`, `/api/v1/meetings/*`). MTG-06 is not built, so two peers behind strict NAT may fail to connect. Meetings were not in the original plan; they are listed in the Tracker as an added feature.

### 6.5 Platform

| ID | Requirement | Priority |
|----|-------------|----------|
| PLT-01 | In-app and email notifications | M |
| PLT-01a | In-app notifications exist for applications, verification, library events, daily tests and meetings. Email is sent only for verification, password reset, account-exists notice and staff invite | M |
| PLT-02 | Audit log of sensitive actions | M |
| PLT-03 | Internal back-office tools: approve colleges, suspend accounts, remove content | M |
| PLT-04 | Report abuse on any content or account | S |

## 7. Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Security | Follows UniBridge_security.md: all listed web attack classes are blocked or heavily mitigated |
| Privacy | Resume and scores are visible only to the student and staff of the student's own college; a resume goes with an application only when the student applies |
| Meetings | Audio and video stay between browsers; the server stores only room, presence and signal rows, which are pruned after two minutes |
| Fairness | Matching uses learning and profile data only, and explains every score |
| Performance | Pages load in under 3 seconds on a normal connection; API p95 under 500 ms; "Jobs for you" opens in under 1 second (scores are pre-computed) |
| Availability | 99.5% target in the first year; daily backups |
| Scalability | Handle 10,000 students and 200 colleges without redesign |
| Accessibility | Meets WCAG 2.1 AA basics (keyboard use, contrast, labels) |
| Compatibility | Latest Chrome, Edge, Firefox, Safari; works on mobile screens |
| Maintainability | Follows UniBridge_Rules.md; test coverage on auth, access control, matching, and core flows |

## 8. Success Metrics

- Share of registered students who take at least 3 daily tests a week
- Number of colleges with at least one video course uploaded
- Share of students who open "Jobs for you" each week
- Application rate on recommended jobs compared with non-recommended jobs
- Number of students placed through the platform
- Zero critical or high security findings in pre-launch testing

## 9. Assumptions and Dependencies

- Colleges are willing to post openings and manage applications through the placement cell.
- Question banks for each domain are created by colleges, faculty, or the platform team.
- Email delivery and cloud video storage services are available.
- Students are 18 or older, or have guardian consent where required by law.
- Legal review of the privacy policy and terms before launch (data protection rules in India and any other target region).

## 10. Risks

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Fake colleges | Loss of trust | Platform-team approval, document check, audit log |
| Too few jobs posted | Matching has little to show | Onboard placement cells early; add external job feeds later |
| Unfair or confusing matching | Students distrust results | Explain every score, exclude personal traits, review weights regularly |
| Misuse of student data | Privacy harm | Same-college visibility, apply-only sharing, access logs |
| Large video storage and bandwidth cost | Budget | Size limits, compression, CDN, signed URLs |
| Not enough domain question content | Low engagement | Start with a few domains, let colleges add questions |
| Cyber attacks | Data loss, downtime | UniBridge_security.md, testing before launch |

## 11. Release Plan

| Release | Contents |
|---------|----------|
| MVP | Accounts, resume builder, daily tests, videos, library, placement cell jobs, smart matching, search, apply, application tracking |
| v1.0 | MFA for college accounts, announcements, analytics, polish, meetings |
| Later | External job feeds, AI resume review, mock interviews, live classes, mobile app, employer accounts |
