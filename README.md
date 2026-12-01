# UniBridge

**A platform that connects students and colleges, and matches every student with the right jobs and internships based on their progress, performance, and domain.**

---

## Overview

UniBridge has two sides: **students** and **colleges**. Students build their resumes, practise their domain every day, and track their own growth. Colleges see that progress, teach online, run their library, and help students with placements.

The website then **recommends and searches jobs and internships for each student** using their progress, performance, and domain. Students can read why a job suits them and **apply directly from the platform**. The college placement cell sees the applications and keeps students updated.

Each side has its own registration and login, so everyone sees only what is meant for them.

## The Problem

- Students have no single place to prepare, practise, and find jobs that actually fit them.
- Job searching is slow because students must filter through openings that do not match their domain or level.
- Colleges cannot easily see how their students are improving day to day.
- Learning videos, library information, and placement news are scattered across different tools.

## User Roles

| Role | Who they are | What they do here |
|------|--------------|-------------------|
| Student | Any student, in any domain | Build resume, practise daily, learn from videos, search the library, find matched jobs, apply |
| College staff | College admin, faculty, placement officer, librarian | Upload courses, track student progress, manage library, post jobs and internships, manage applications |

New colleges are checked by the platform team before they are activated (a small internal back-office step, not part of the public screens).

## Features

### For Students

- **Resume builder**: create and edit a resume using ready templates, then download it as a PDF.
- **Domain selection**: choose a field (IT, medical, teaching, commerce, engineering, etc.) to get relevant practice and content.
- **Daily self-examination**: short daily quizzes and practice questions for the chosen domain, with a score history.
- **Progress dashboard**: streaks, scores, strengths, weak topics, and improvement over time.
- **Online learning**: watch the videos and course material uploaded by their college.
- **Library search**: browse college library books by category and see whether each is in stock or out of stock.
- **Jobs for you**: jobs and internships ranked by how well they fit the student (see Smart Job Matching below).
- **Search and filters**: search by keyword, domain, type, location, work mode, and deadline.
- **Apply from the platform**: choose a resume, add a short note, and apply in one step.
- **My applications**: track every application from Applied to Offer.

### For Colleges

- **Student progress view**: see how students are performing and improving, by department, year, or individual.
- **Video upload**: publish lecture videos and notes organised by subject and course.
- **Library management**: a dedicated Library section where the college adds books, edits details, updates stock, imports many books from a CSV file, and issues and returns books (see College Library Portal below).
- **Placement cell tools**: a live placement board where the college publishes jobs and internships, searches and filters drives, closes or reopens them, reviews applicants, updates each application's status, marks students as placed, and exports the visible drives (see Placement Module below).
- **Announcements**: post notices and upcoming placement drives.

## Smart Job Matching

Students do not have to hunt through a long list. UniBridge ranks openings for each student and explains the ranking.

| Signal | What it looks at | Weight |
|--------|------------------|--------|
| Domain fit | The student's chosen domain against the job's domain | 30% |
| Skills fit | Skills on the student's resume against skills the job needs | 25% |
| Performance | Recent average score in daily tests, compared with the job's minimum score (if set) | 20% |
| Progress | Learning streak, how often the student practises, and course completion | 15% |
| Eligibility and preferences | Graduation year, preferred location and work mode | 10% |

- Each job shows a **match percentage** and a **"Why you match"** breakdown.
- Jobs the student is not eligible for (for example, wrong graduation year or deadline passed) are hidden or clearly marked. If a job needs a higher score, the student sees how much to improve.
- Recommendations refresh after every daily test, every resume change, and every night.
- Only learning and profile data is used. Personal traits such as gender, religion, or caste are **never** used.

### Where Jobs Come From

- The college **placement cell** posts campus drives and openings it receives from employers (employer name and details are entered by the college).
- Later, official job feeds can be added to widen the search.

### Apply and Track

1. Student opens a job and checks the match breakdown.
2. Student picks a resume (a PDF copy is saved with the application) and adds an optional note.
3. Student taps **Apply**. The college placement cell is notified.
4. The placement cell updates the status: Applied, Shortlisted, Interview, Offered, Joined, or Rejected.
5. The student sees every change in **My applications** and gets a notification.

## Library Module

| Feature | Description |
|---------|-------------|
| Catalogue | Books grouped by type, subject, author |
| Stock status | In stock / out of stock, with available copy count |
| Search and filter | By title, category, author, or availability |
| Admin tools | Librarian adds, edits, and removes books, updates stock, and imports from CSV |

### College Library Portal

Each college manages its own library from the **Library** section of the college dashboard. Only the librarian and college admin can change library data; students can only search.

| Task | What the college can do |
|------|------------------------|
| Add a book | Title, author, ISBN, publisher, edition, language, category, shelf location, number of copies |
| Edit or remove | Change any detail; removing a book hides it (it is not erased, so history is kept) |
| Update stock | Add copies, or reduce copies because of lost, damaged, or correction, with a reason |
| Bulk import | Upload a CSV file of books; a preview shows errors before anything is saved |
| Issue and return | Give a book to a student by Student ID, set a due date, mark returned |
| Reports | Out-of-stock books, low-stock books, overdue books, most-issued books |
| History | A log of every stock change and who made it |

Students then see the updated status straight away: **In stock** (with copies available) or **Out of stock**.

## Placement Module

The placement cell works from `/college/placements`. The board is built from live `Opportunity` and `Application` records for the signed-in staff member's college, not sample data.

| Feature | Description |
|---------|-------------|
| Board | Open, closed, and all tabs with counts; four summary cards; application funnel |
| Search | By role, employer, or domain, combined with the selected tab |
| Publish a drive | Employer, title, type, description, domain, skills, minimum score, graduation year, location, work mode, pay, deadline, and link |
| Close or reopen | Change a drive's open state from its card |
| Applicants | Right-hand drawer with student details, match score at apply, cover note, and applied date |
| Status updates | Applied, Shortlisted, Interview, Offered, Rejected, and Joined; the student receives an in-app notification |
| Mark placed | Sets the application to Joined and updates the placement figures |
| Export | Download the drives currently visible as a CSV file |
| Expiry | A drive past its deadline is labelled Expired and counted as closed |

Only the placement officer and college admin can publish, close, or change a status. Other college staff can view the board. The full behaviour, API list, and verification notes are in [`docs/placements.md`](docs/placements.md).

## How It Works

1. A student or college registers and logs in with the matching role.
2. The student builds a resume and picks a domain.
3. The student practises daily and the platform records the progress.
4. The college views progress, uploads learning videos, and guides students.
5. The placement cell posts jobs and internships.
6. UniBridge ranks the openings for each student by domain, skills, performance, and progress.
7. The student applies from the platform, and the placement cell manages the applications.
8. The student tracks the result and gets placed.

## Login and IDs

The login page asks for the details that identify who is signing in: **which college**, **the person's own ID**, and the password.

| Role | Login page asks for |
|------|--------------------|
| Student | College ID, Student ID, Password |
| College staff | College ID, Staff ID, Password |

### The IDs

| ID | Format | Who issues it | Notes |
|----|--------|---------------|-------|
| College ID | `COL-` + 6 characters (example `COL-7K2M9X`) | Platform, when the college is approved | Unique for every college |
| Student ID | The college's own roll or enrolment number | The college | Unique inside that college; the same number can exist in another college, which is why the College ID is also needed |
| Staff ID | Employee number or code | College admin | Unique inside the college |

Email is still collected for verification, password reset, and notifications.

### Details collected at registration

| Role | Details |
|------|--------|
| Student | Full name, College ID, Student ID, department, course, year, college email, phone, preferred job location and work mode |
| College | College name, address, city, state, university or affiliation, college type, official email, phone, website, registration or affiliation number, authorised person's name and designation |

A college can also upload a **list of valid Student IDs** (CSV). A student whose ID is on the list is linked to the college automatically; others wait for college approval.

## Authentication and Access Control

- Separate registration and login for **Student** and **College**, using the IDs above.
- Role-based access control (RBAC): each role can only open its own pages and data.
- Password hashing (Argon2id), secure sessions, and email verification.
- Colleges go through an approval step before they can use the platform.
- A student's resume and scores are visible only to the student and to staff of the student's own college. A resume goes with an application only when the student applies.
- Input validation, rate limiting on login, and HTTPS everywhere.

## Suggested Tech Stack

| Layer | Options |
|-------|---------|
| Frontend | React or Next.js, Tailwind CSS |
| Backend | Node.js (Express) or Python (Flask / Django) |
| Database | PostgreSQL or MySQL |
| Authentication | Server-side sessions with role checks |
| Video and file storage | Cloud storage (AWS S3, Cloudinary, or similar) |
| Background jobs | Queue worker for match scores, emails, and file checks |
| Resume export | PDF generation library |
| Hosting | Vercel / Render / AWS |

## Main Database Entities

| Entity | Key fields |
|--------|-----------|
| User | id, email, password hash, role, login ID (Student ID or Staff ID) |
| Student | user id, college id, domain, year, job preferences |
| College | user id, name, location, approval status |
| Resume | student id, education, skills, projects, experience |
| Daily Test / Result | student id, domain, date, score |
| Course / Video | college id, subject, title, video URL |
| Book | college id, title, category, author, ISBN, publisher, total and available copies |
| Book Stock Log | book id, changed by, copies added or removed, reason, date |
| Student ID List | college id, student ID, name, department (optional upload) |
| Opportunity (job or internship) | college id, employer name, type, domain, required skills, minimum score, graduation year, deadline |
| Job Recommendation | student id, opportunity id, match score, reasons |
| Saved Job | student id, opportunity id |
| Application | student id, opportunity id, resume copy, status |

## Roadmap

| Phase | Goal | Includes |
|-------|------|----------|
| 1 | Foundation | College and student registration and login, basic dashboards |
| 2 | Student core | Resume builder, domain selection, daily practice, progress |
| 3 | College tools | Video upload, student progress view, library module |
| 4 | Jobs | Placement cell job posting, smart matching, search, apply, application tracking |
| 5 | Polish | Notifications, analytics, mobile-friendly design, testing, deployment |

## Future Enhancements

- External job feeds to widen the search
- AI resume review and personalised study suggestions
- Mock interviews and aptitude tests
- Skill certificates and badges
- Live classes and discussion forums
- Email and mobile notifications
- Employer accounts and background checks (a later stage, if needed)
- Mobile app

## Status

In development. The account and role foundation, college library portal, and the college placement workspace are implemented; the student screens, job match engine, and apply flow are in progress. Email delivery and launch hardening are still ahead. Progress is tracked in `Tracker.md`, and the placement feature is documented in `docs/placements.md`.

## License

To be decided by the project owner.
