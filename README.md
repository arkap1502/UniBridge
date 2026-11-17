# UniBridge

**A single platform that connects students, colleges, and employers, from daily skill-building to getting hired.**

> Project name is a UniBridge. Rename it to whatever you like.

---

## Overview

CampusConnect is a web platform with three sides: **students**, **colleges**, and **companies**. Students build their resumes, practise their domain knowledge every day, and track their own growth. Colleges see that progress, teach online, run their library, and help students find internships and jobs. Companies from every field (corporate, medical, teaching, and more) search resumes and hire.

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
- **Library management**: add books, update categories and stock counts, mark books issued or returned.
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
| Admin tools | Librarian adds, edits, and removes books and updates stock |

## How It Works

1. A student, college, or company registers and logs in with the matching role.
2. The student builds a resume and picks a domain.
3. The student practises daily and the platform records the progress.
4. The college views progress, uploads learning videos, and guides students.
5. The college and companies post internships and jobs.
6. Companies search resumes, shortlist candidates, and contact them.
7. Students apply, get shortlisted, and get placed.
8. Before hiring, a company can send a background-check request to the student's college, and the college responds through the platform.

## Authentication and Access Control

- Separate registration and login for **Student**, **College**, and **Company**.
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
| User | id, email, password hash, role |
| Student | user id, college id, domain, year, resume visibility |
| College | user id, name, location, approval status |
| Company | user id, name, industry, approval status |
| Resume | student id, education, skills, projects, experience |
| Daily Test / Result | student id, domain, date, score |
| Course / Video | college id, subject, title, video URL |
| Book | college id, title, category, author, total and available copies |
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
