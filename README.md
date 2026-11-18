# UniBridge

**A single platform that connects students, colleges, and employers, from daily skill-building to getting hired.**

---

## Overview

UniBridge is a web platform with three sides: **students**, **colleges**, and **companies**. Students build their resumes, practise their domain knowledge every day, and track their own growth. Colleges see that progress, teach online, run their library, and help students find internships and jobs. Companies from every field (corporate, medical, teaching, and more) search resumes and hire.

Each side has its own registration and login, so everyone sees only what is meant for them.

## The Problem

- Students have no single place to prepare, practise, and get noticed by employers.
- Colleges cannot easily see how their students are improving day to day.
- Companies struggle to find students with the right skills in the right domain.
- Learning videos, library information, and placement news are scattered across different tools.

## User Roles

| Role | Who they are | What they do here |
|------|--------------|-------------------|
| Student | Any student, in any domain | Build resume, practise daily, learn from videos, search library, apply to jobs |
| College | College admin, faculty, placement office, librarian | Upload courses, track student progress, manage library, post and forward opportunities |
| Company | Recruiters from any industry | Post jobs and internships, search and view resumes, shortlist candidates, request background verification from the college |

## Features

### For Students

- **Resume builder**: create and edit a resume using ready templates, then download it as a PDF.
- **Domain selection**: choose a field (IT, medical, teaching, commerce, engineering, etc.) to get relevant practice and content.
- **Daily self-examination**: short daily quizzes and practice questions for the chosen domain, with a score history.
- **Progress dashboard**: streaks, scores, strengths, weak topics, and improvement over time.
- **Online learning**: watch the videos and course material uploaded by their college.
- **Library search**: browse college library books by category and see whether each is in stock or out of stock.
- **Jobs and internships**: view openings from companies and from the college, and apply directly.

### For Colleges

- **Student progress view**: see how students are performing and improving, by department, year, or individual.
- **Video upload**: publish lecture videos and notes organised by subject and course.
- **Library management**: a dedicated Library section where the college adds books, edits details, updates stock, imports many books from a CSV file, and issues and returns books (see College Library Portal below).
- **Placement support**: find internships and jobs for this year, share them with students, and track who applied or got placed.
- **Announcements**: post notices and upcoming placement drives.
- **Verification requests**: receive background-check requests from companies, confirm or correct the student's records, and send back an official response.

### For Companies

- **Company profile**: verified account with industry and contact details.
- **Resume search**: filter by domain, skills, college, year, and score level.
- **Resume access**: view and download resumes of students who have chosen to make them visible.
- **Post openings**: publish jobs and internships and manage applicants.
- **Shortlisting**: save and track promising candidates.
- **Background verification**: send a request to a student's college to confirm details such as enrolment, course, marks, attendance, and conduct, then view the college's reply inside the platform.

### Library Module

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

## How It Works

1. A student, college, or company registers and logs in with the matching role.
2. The student builds a resume and picks a domain.
3. The student practises daily and the platform records the progress.
4. The college views progress, uploads learning videos, and guides students.
5. The college and companies post internships and jobs.
6. Companies search resumes, shortlist candidates, and contact them.
7. Students apply, get shortlisted, and get placed.
8. Before hiring, a company can send a background-check request to the student's college, and the college responds through the platform.

## Login and IDs

The login page asks for the details that identify who is signing in: **which college or which company**, **the person's own ID**, and the password.

| Role | Login page asks for |
|------|--------------------|
| Student | College ID, Student ID, Password |
| College staff | College ID, Staff ID, Password |
| Company recruiter | Company ID, Recruiter ID, Password |
| Platform admin | Email, Password, and a second-step code |

### The IDs

| ID | Format | Who issues it | Notes |
|----|--------|---------------|-------|
| College ID | `COL-` + 6 characters (example `COL-7K2M9X`) | Platform, when the college is approved | Unique for every college |
| Company ID | `CMP-` + 6 characters (example `CMP-4R8T1B`) | Platform, when the company is approved | Unique for every company |
| Student ID | The college's own roll or enrolment number | The college | Unique inside that college; the same number can exist in another college, which is why the College ID is also needed |
| Staff ID | Employee number or code | College admin | Unique inside the college |
| Recruiter ID | Employee number or code | Company admin | Unique inside the company |

Email is still collected for verification, password reset, and notifications.

### Details collected at registration

| Role | Details |
|------|--------|
| Student | Full name, College ID, Student ID, department, course, year, college email, phone |
| College | College name, address, city, state, university or affiliation, college type, official email, phone, website, registration or affiliation number, authorised person's name and designation |
| Company | Company name, registration number (CIN or GSTIN), industry, size, address, website, HR contact name, official email, phone |

A college can also upload a **list of valid Student IDs** (CSV). A student whose ID is on the list is linked to the college automatically; others wait for college approval.

## Authentication and Access Control

- Separate registration and login for **Student**, **College**, and **Company**, using the IDs above.
- Role-based access control (RBAC): each role can only open its own pages and data.
- Password hashing (bcrypt or Argon2), secure sessions or JWT, and optional email verification.
- Companies and colleges go through an approval step before they can access student data.
- Students control whether their resume is visible to companies.
- Background-check requests are logged, sent only to the student's own college, and share only the details the student has agreed to (consent step).
- Input validation, rate limiting on login, and HTTPS everywhere.

## Suggested Tech Stack

| Layer | Options |
|-------|---------|
| Frontend | React or Next.js, Tailwind CSS |
| Backend | Node.js (Express) or Python (Flask / Django) |
| Database | PostgreSQL or MySQL |
| Authentication | JWT or session-based, with role checks |
| Video and file storage | Cloud storage (AWS S3, Cloudinary, or similar) |
| Resume export | PDF generation library |
| Hosting | Vercel / Render / AWS |

## Main Database Entities

| Entity | Key fields |
|--------|-----------|
| User | id, email, password hash, role, login ID (Student ID, Staff ID, or Recruiter ID) |
| Student | user id, college id, domain, year, resume visibility |
| College | user id, name, location, approval status |
| Company | user id, name, industry, approval status |
| Resume | student id, education, skills, projects, experience |
| Daily Test / Result | student id, domain, date, score |
| Course / Video | college id, subject, title, video URL |
| Book | college id, title, category, author, ISBN, publisher, total and available copies |
| Book Stock Log | book id, changed by, copies added or removed, reason, date |
| Student ID List | college id, student ID, name, department (optional upload) |
| Opportunity | posted by, type (job or internship), domain, deadline |
| Application | student id, opportunity id, status |
| Verification Request | company id, college id, student id, details requested, consent status, response, date |

## Roadmap

| Phase | Goal | Includes |
|-------|------|----------|
| 1 | Foundation | Role-based registration and login, basic dashboards |
| 2 | Student core | Resume builder, domain selection, daily practice |
| 3 | College tools | Video upload, student progress view, library module |
| 4 | Hiring | Job and internship posting, resume search, applications, background-check requests |
| 5 | Polish | Notifications, analytics, mobile-friendly design, testing, deployment |

## Future Enhancements

- AI resume review and personalised study suggestions
- Mock interviews and aptitude tests
- Skill certificates and badges
- Live classes and discussion forums
- Email and mobile notifications
- Admin analytics for placement statistics
- Mobile app

## Status

Concept and planning stage.

## License

To be decided by the project owner.
