# Product Requirements Document (PRD): UniBridge

| | |
|---|---|
| Version | 0.1 (Draft) |
| Status | Planning |
| Related docs | UniBridge_Techspec.md, UniBridge_AppFlow.md, UniBridge_Schema.md, UniBridge_Implementationplan.md, UniBridge_Tracker.md, UniBridge_Rules.md, UniBridge_security.md |

---

## 1. Purpose

UniBridge is a web platform that connects **students**, **colleges**, and **companies** in one place. Students build resumes and improve their domain knowledge every day. Colleges track that improvement, teach online, run their library, and help with placements. Companies from any field search resumes, hire, and verify a student's background with the college.

## 2. Vision and Goals

**Vision:** every student, in any domain, can prepare, get noticed, and get hired through one trusted platform.

| # | Goal | How we know it works |
|---|------|----------------------|
| G1 | Help students prepare continuously | Students complete daily practice and their scores improve over time |
| G2 | Give colleges visibility into student progress | Colleges use the progress dashboard weekly |
| G3 | Make hiring easier for companies | Companies find candidates and post openings without leaving the platform |
| G4 | Build trust in student data | Background checks are answered by the college inside the platform |
| G5 | Keep everyone's data safe | No critical security issues at launch (see UniBridge_security.md) |

## 3. Users and Roles

| Role | Description | Needs |
|------|-------------|-------|
| Student | Any student in any domain (IT, medical, teaching, commerce, engineering, arts, etc.) | Resume, daily practice, learning videos, library, jobs |
| College Admin | Manages the college account and its users | Approve students, manage staff, see overall reports |
| Faculty | Teaching staff | Upload videos and notes, view their students' progress |
| Placement Officer | College placement cell | Post and forward opportunities, answer verification requests |
| Librarian | Manages library | Add books, update stock |
| Company Recruiter | Hiring person from any company | Search resumes, post jobs, shortlist, verify background |
| Platform Admin | Runs the platform | Approve colleges and companies, handle abuse, view audit logs |

Each role has its own registration and login flow.

## 4. Scope

### In scope (MVP)

- Role-based registration, login, email verification, and admin approval for colleges and companies
- Student resume builder with PDF export
- Domain selection and daily self-examination (quizzes) with progress tracking
- College video upload and student video viewing
- Library catalogue with in-stock / out-of-stock status
- Jobs and internships: posting, browsing, applying
- Company resume search and access (only for resumes students make visible)
- Background-check requests from companies to colleges
- Notifications (in-app and email)

### Out of scope (for now)

- Live video classes and chat
- Payments and paid courses
- Native mobile apps
- AI features (resume review, mock interviews), planned for later

## 5. User Stories

### Student
- As a student, I can register with my college and be confirmed by the college, so my profile is trusted.
- As a student, I can build and download my resume, so I can apply anywhere.
- As a student, I can pick my domain and take a short daily test, so I can improve every day.
- As a student, I can see my score history and weak topics, so I know what to study.
- As a student, I can watch videos my college uploaded, so I can learn my subjects.
- As a student, I can search the library and see if a book is in stock, so I do not make a wasted trip.
- As a student, I can apply to jobs and internships and track my applications.
- As a student, I can choose whether companies see my resume, and approve or reject background-check requests.

### College (Admin, Faculty, Placement Officer, Librarian)
- As a college admin, I can approve students from my college.
- As a faculty member, I can upload videos and notes by subject.
- As a college, I can see student progress by department, year, or individual.
- As a placement officer, I can post and share internships and jobs for this year and see who applied or got placed.
- As a placement officer, I can answer a company's background-check request.
- As a librarian, I can add books, edit them, import many at once from a CSV file, update stock, and issue and return books from the Library section.
- As a user on the login page, I enter my College or Company ID, my own ID, and my password, so the platform knows exactly who I am and where I belong.

### Company
- As a recruiter, I can create a company profile and get it approved.
- As a recruiter, I can search resumes by domain, skills, college, year, and score level.
- As a recruiter, I can post jobs or internships and manage applicants.
- As a recruiter, I can shortlist candidates.
- As a recruiter, I can ask the student's college to verify their background.

### Platform Admin
- As an admin, I can approve or reject colleges and companies, suspend accounts, and read audit logs.

## 6. Functional Requirements

Priority: **M** = Must (MVP), **S** = Should, **C** = Could.

### 6.1 Accounts and Access

| ID | Requirement | Priority |
|----|-------------|----------|
| AUTH-01 | Separate registration for Student, College, and Company | M |
| AUTH-02 | Email verification before first login | M |
| AUTH-03 | Login, logout, and "log out of all devices" | M |
| AUTH-04 | Password reset by emailed one-time link | M |
| AUTH-05 | Role-based access control on every page and API | M |
| AUTH-06 | Platform admin approves colleges and companies | M |
| AUTH-07 | College confirms each student (roll number / college email) | M |
| AUTH-08 | Multi-factor authentication for college, company, and admin accounts | S |
| AUTH-09 | Login page asks for organisation ID (College ID or Company ID), the user's own ID (Student ID, Staff ID, or Recruiter ID), and password | M |
| AUTH-10 | Platform issues a unique College ID and Company ID when the organisation is approved | M |
| AUTH-11 | College can upload a list of valid Student IDs (CSV); matching students are linked automatically | S |
| AUTH-12 | Registration collects the full details listed in UniBridge_README.md (Login and IDs) for each role | M |

### 6.2 Student

| ID | Requirement | Priority |
|----|-------------|----------|
| STU-01 | Profile: personal details, College ID, Student ID, department, year, domain | M |
| STU-02 | Resume builder: education, skills, projects, experience, certificates | M |
| STU-03 | Resume templates and PDF download | M |
| STU-04 | Resume visibility setting: private / visible to companies | M |
| STU-05 | Daily test for chosen domain; score saved | M |
| STU-06 | Progress dashboard: streak, score trend, weak topics | M |
| STU-07 | Video library from own college; resume watching where left off | M |
| STU-08 | Library search with stock status | M |
| STU-09 | Browse and apply to jobs and internships; track status | M |
| STU-10 | Approve or reject verification requests | M |

### 6.3 College

| ID | Requirement | Priority |
|----|-------------|----------|
| COL-01 | Student roster: approve, reject, remove | M |
| COL-02 | Progress analytics by department, year, student | M |
| COL-03 | Upload videos and notes, organise by subject and course | M |
| COL-04 | Library management: books, categories, stock, issue / return | M |
| COL-05 | Post internships and jobs; see applicants and placements | M |
| COL-06 | Announcements to students | S |
| COL-07 | Receive and answer background-check requests | M |
| COL-08 | Manage staff accounts and their permissions | S |

### 6.3.1 College Library Management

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

### 6.4 Company

| ID | Requirement | Priority |
|----|-------------|----------|
| CMP-01 | Company profile with industry and contact details | M |
| CMP-02 | Resume search with filters (domain, skills, college, year, score band) | M |
| CMP-03 | View and download resumes marked visible by students | M |
| CMP-04 | Post jobs and internships; manage applicants | M |
| CMP-05 | Shortlist and note candidates | S |
| CMP-06 | Send background-check request to a student's college | M |

### 6.5 Platform

| ID | Requirement | Priority |
|----|-------------|----------|
| PLT-01 | In-app and email notifications | M |
| PLT-02 | Audit log of sensitive actions | M |
| PLT-03 | Admin tools: approvals, suspensions, content removal | M |
| PLT-04 | Report abuse on any content or account | S |

## 7. Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Security | Follows UniBridge_security.md: all listed web attack classes are blocked or heavily mitigated |
| Privacy | Resume shared only when the student allows it; background checks share only consented details |
| Performance | Pages load in under 3 seconds on a normal connection; API p95 under 500 ms |
| Availability | 99.5% target in the first year; daily backups |
| Scalability | Handle 10,000 students and 200 companies without redesign |
| Accessibility | Meets WCAG 2.1 AA basics (keyboard use, contrast, labels) |
| Compatibility | Latest Chrome, Edge, Firefox, Safari; works on mobile screens |
| Maintainability | Follows UniBridge_Rules.md; test coverage on auth, access control, and core flows |

## 8. Success Metrics

- Share of registered students who take at least 3 daily tests a week
- Number of colleges with at least one video course uploaded
- Number of companies that post a job or view a resume each month
- Average time for a college to answer a background-check request
- Zero critical or high security findings in pre-launch testing

## 9. Assumptions and Dependencies

- Colleges are willing to confirm their students and answer background checks.
- Question banks for each domain are created by colleges, faculty, or the platform team.
- Email delivery and cloud video storage services are available.
- Students are 18 or older, or have guardian consent where required by law.
- Legal review of the privacy policy and terms before launch (data protection rules in India and any other target region).

## 10. Risks

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Fake colleges or companies | Loss of trust | Admin approval, document check, audit log |
| Misuse of student data | Privacy harm | Consent, access logs, minimum data sharing |
| Large video storage and bandwidth cost | Budget | Size limits, compression, CDN, signed URLs |
| Not enough domain question content | Low engagement | Start with a few domains, let colleges add questions |
| Cyber attacks | Data loss, downtime | UniBridge_security.md, testing before launch |

## 11. Release Plan

| Release | Contents |
|---------|----------|
| MVP | Accounts, resume builder, daily tests, videos, library, jobs, resume search, background check |
| v1.0 | MFA for all org roles, announcements, analytics, polish |
| Later | AI resume review, mock interviews, live classes, mobile app |
