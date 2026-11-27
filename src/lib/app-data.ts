/**
 * Demo content for the screens that go beyond the original design deck.
 * Same fictional world as deck-data.ts: Riya Sharma, B.Tech CSE 2028, at
 * Calcutta Institute of Technology.
 */

/* ---------------------------------------------------------------- student */

export const todayPlan = [
  {
    title: "SQL joins — daily test",
    meta: "10 questions · about 8 minutes",
    status: "In progress",
    tone: "teal" as const,
  },
  {
    title: "Resume review",
    meta: "2 suggestions left from your mentor",
    status: "Next",
    tone: "amber" as const,
  },
  {
    title: "Apply to SW Developer Intern",
    meta: "Acme Tech closes in 3 days · 92% match",
    status: "Today",
    tone: "blue" as const,
  },
];

export const dashboardActivity = [
  { title: "Scored 86% in Operating Systems", meta: "Daily test · 2 hours ago" },
  { title: "Acme Tech shortlisted you", meta: "Applications · yesterday" },
  { title: "Returned “Database System Concepts”", meta: "Library · 2 days ago" },
];

export const dashboardReminders = [
  { title: "Interview with Nova Analytics", meta: "Friday, 10:30 AM · Online", tone: "blue" as const },
  { title: "2 library books due", meta: "14 Nov · renew in the library", tone: "amber" as const },
];

export const resumeProfile = {
  name: "Riya Sharma",
  headline: "B.Tech Computer Science · 2028",
  email: "riya.sharma@example.edu",
  phone: "+91 98•••• 4412",
  location: "Kolkata, West Bengal",
  links: ["github.com/riyasharma", "linkedin.com/in/riyasharma"],
  summary:
    "Third-year Computer Science student who likes turning messy data into clear answers. Comfortable with Python, SQL and Git; currently building web features for a campus startup.",
  skills: ["Python", "SQL", "Git", "React", "Data analysis", "Problem solving"],
  experience: [
    {
      role: "Web Development Intern",
      company: "BrightEd · Kolkata",
      period: "Jun – Aug 2025",
      points: [
        "Built three dashboard screens in React used by 400+ students.",
        "Cut report load time from 4.2s to 1.1s with memoised SQL queries.",
      ],
    },
  ],
  projects: [
    {
      name: "CampusBus",
      stack: "Next.js · PostgreSQL",
      points: ["Live bus timings for 1,200 students", "Role-based admin panel"],
    },
    {
      name: "Result Analyser",
      stack: "Python · Pandas",
      points: ["Department-wise score trends from 5 years of result PDFs"],
    },
  ],
  education: {
    course: "B.Tech, Computer Science",
    college: "Calcutta Institute of Technology",
    period: "2024 – 2028",
    score: "CGPA 8.4 / 10",
  },
  certifications: ["Google Data Analytics (2025)", "NPTEL DBMS — Elite"],
};

export const resumeSuggestions = [
  {
    title: "Add one measured outcome to CampusBus",
    body: "Numbers make projects credible — e.g. “used by 1,200 students daily”.",
    done: false,
  },
  {
    title: "Move Python above Git in skills",
    body: "The placement cell ranks skills by how many matched jobs ask for them.",
    done: false,
  },
  {
    title: "Link your Result Analyser repository",
    body: "Recruiters opened your GitHub twice; make the project easy to find.",
    done: true,
  },
];

export const resumeVersions = [
  { label: "Placement cell v3", date: "12 Nov 2026", note: "Current · reviewed by mentor" },
  { label: "Internship v2", date: "04 Sep 2026", note: "Used for BrightEd" },
  { label: "First draft", date: "18 Jul 2026", note: "Archived" },
];

export const dailyTest = {
  topic: "Information Technology · SQL",
  subject: "SQL joins",
  total: 10,
  /** Questions already answered earlier today; the quiz resumes here. */
  answered: 6,
  secondsLeft: 312,
  questions: [
    {
      id: "q1",
      prompt:
        "Which join returns every row from the left table, plus matches from the right table?",
      options: ["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "CROSS JOIN"],
    },
    {
      id: "q2",
      prompt: "A table has 4 rows and the other has 3. What is the maximum size of a CROSS JOIN?",
      options: ["7 rows", "12 rows", "4 rows", "3 rows"],
    },
    {
      id: "q3",
      prompt: "Which clause filters rows after grouping?",
      options: ["WHERE", "HAVING", "ORDER BY", "LIMIT"],
    },
    {
      id: "q4",
      prompt: "Two tables share a column name. What does USING(col) do in a join?",
      options: [
        "Joins on that column and shows it once",
        "Renames the column",
        "Deletes duplicate rows",
        "Creates an index",
      ],
    },
    {
      id: "q5",
      prompt: "Which join keeps rows that have no match on either side?",
      options: ["INNER JOIN", "LEFT JOIN", "FULL OUTER JOIN", "CROSS JOIN"],
    },
    {
      id: "q6",
      prompt: "A LEFT JOIN with a WHERE filter on the right table behaves most like which join?",
      options: ["INNER JOIN", "CROSS JOIN", "SELF JOIN", "FULL OUTER JOIN"],
    },
    {
      id: "q7",
      prompt: "What does a self join require to be useful?",
      options: ["Two aliases for one table", "A temporary table", "A UNION", "A primary key"],
    },
    {
      id: "q8",
      prompt: "Which join type can multiply rows unexpectedly when keys are duplicated?",
      options: ["Any join", "Only INNER JOIN", "Only CROSS JOIN", "Joins never multiply rows"],
    },
    {
      id: "q9",
      prompt: "In a three-table join, what should you join first?",
      options: [
        "The pair with the narrowest filter",
        "The largest table",
        "Alphabetically",
        "It never matters",
      ],
    },
    {
      id: "q10",
      prompt: "Which keyword removes duplicate rows from a join result?",
      options: ["DISTINCT", "UNIQUE", "GROUP BY 1", "HAVING"],
    },
  ],
} as const;

export const topicMastery = [
  { topic: "SQL joins", score: 58, delta: 12, band: "Weak" },
  { topic: "Normalisation", score: 74, delta: 6, band: "Improving" },
  { topic: "Python basics", score: 91, delta: 2, band: "Strong" },
  { topic: "Operating systems", score: 86, delta: 8, band: "Strong" },
  { topic: "Data structures", score: 69, delta: -3, band: "Improving" },
  { topic: "Networking", score: 63, delta: 4, band: "Improving" },
] as const;

export const weeklyPractice = [
  { label: "Mon", value: 18 },
  { label: "Tue", value: 24 },
  { label: "Wed", value: 12 },
  { label: "Thu", value: 30 },
  { label: "Fri", value: 22 },
  { label: "Sat", value: 34 },
  { label: "Sun", value: 15 },
];

/** 12 weeks of practice intensity: 0 none … 3 deep session. */
export const practiceStreak = Array.from({ length: 84 }, (_, index) => {
  const seed = (index * 7 + 3) % 11;
  if (seed < 2) return 0;
  if (seed < 5) return 1;
  if (seed < 8) return 2;
  return 3;
});

export const progressMilestones = [
  { title: "7-day streak", meta: "Achieved 12 days ago", done: true, progress: 100 },
  { title: "Score above 80% for a week", meta: "Hit 86% on Sunday", done: true, progress: 100 },
  { title: "Finish the SQL track", meta: "4 of 6 topics mastered", done: false, progress: 67 },
  { title: "Resume ready for placements", meta: "2 suggestions left", done: false, progress: 33 },
];

/** Weekly practice target used by the progress page. */
export const practiceGoalMinutes = 180;

/** Daily tests, newest first — the history table on the progress page. */
export const recentTests = [
  { date: "Today", topic: "Operating systems", questions: 10, score: 86, change: 4 },
  { date: "Yesterday", topic: "SQL joins", questions: 10, score: 74, change: 12 },
  { date: "25 Nov", topic: "Data structures", questions: 10, score: 78, change: -3 },
  { date: "24 Nov", topic: "Python basics", questions: 10, score: 91, change: 2 },
  { date: "23 Nov", topic: "Networking", questions: 10, score: 63, change: 4 },
  { date: "22 Nov", topic: "Normalisation", questions: 10, score: 74, change: 6 },
];

export const learnCategories = [
  { label: "All tracks", count: 12 },
  { label: "SQL", count: 4 },
  { label: "Python", count: 3 },
  { label: "Web", count: 3 },
  { label: "Aptitude", count: 2 },
];

export const learnModules = [
  {
    id: "sql-joins",
    title: "Joins, step by step",
    tutor: "Meera Iyer",
    minutes: 24,
    lessons: 6,
    progress: 66,
    tag: "SQL",
    level: "Core",
    tone: "teal" as const,
  },
  {
    id: "sql-windows",
    title: "Window functions without fear",
    tutor: "Meera Iyer",
    minutes: 31,
    lessons: 7,
    progress: 15,
    tag: "SQL",
    level: "Advanced",
    tone: "blue" as const,
  },
  {
    id: "python-lists",
    title: "Python for data work",
    tutor: "Arjun Nair",
    minutes: 42,
    lessons: 9,
    progress: 100,
    tag: "Python",
    level: "Core",
    tone: "teal" as const,
  },
  {
    id: "react-forms",
    title: "Forms that don't fight back",
    tutor: "Sana Qureshi",
    minutes: 28,
    lessons: 5,
    progress: 0,
    tag: "Web",
    level: "Core",
    tone: "amber" as const,
  },
  {
    id: "apti-percent",
    title: "Percentages in 20 minutes",
    tutor: "Placement cell",
    minutes: 20,
    lessons: 4,
    progress: 0,
    tag: "Aptitude",
    level: "Warm-up",
    tone: "amber" as const,
  },
  {
    id: "web-git",
    title: "Git habits for teams",
    tutor: "Sana Qureshi",
    minutes: 18,
    lessons: 4,
    progress: 38,
    tag: "Web",
    level: "Core",
    tone: "blue" as const,
  },
];

export const continueLearning = {
  title: "Joins, step by step",
  lesson: "Lesson 4 · Left, right and full joins",
  progress: 66,
  minutesLeft: 9,
};

export const studentBorrowed = [
  {
    title: "Database System Concepts",
    author: "Silberschatz",
    due: "18 Nov",
    status: "Active" as const,
  },
  { title: "Clean Code", author: "Robert C. Martin", due: "14 Nov", status: "Overdue" as const },
  { title: "Head First SQL", author: "Lynn Beighley", due: "02 Dec", status: "Active" as const },
];

export const libraryPicks = [
  { title: "Designing Data-Intensive Applications", author: "Martin Kleppmann", shelf: "CS-04" },
  { title: "Python Crash Course", author: "Eric Matthes", shelf: "CS-11" },
  { title: "The Pragmatic Programmer", author: "Hunt & Thomas", shelf: "CS-07" },
  { title: "Statistics for Engineers", author: "Navidi", shelf: "MA-02" },
];

export const jobFilters = [
  { label: "All roles", count: 5 },
  { label: "Internships", count: 3 },
  { label: "Full-time", count: 2 },
  { label: "Remote", count: 2 },
];

export const jobProcess = [
  { step: "Application review", detail: "Placement cell checks eligibility", state: "done" },
  { step: "Online assessment", detail: "60 minutes · SQL + aptitude", state: "done" },
  { step: "Technical interview", detail: "Week of 24 Nov", state: "current" },
  { step: "Offer", detail: "Usually within 5 working days", state: "next" },
] as const;

export const similarJobs = [
  { title: "Backend Intern", company: "Orion Systems", match: "84%" },
  { title: "Data Analyst Intern", company: "Nova Analytics", match: "81%" },
];

export const applicationTimeline = [
  {
    job: "SW Developer Intern",
    company: "Acme Tech",
    status: "Shortlisted",
    note: "Technical interview scheduled — week of 24 Nov",
  },
  {
    job: "Junior Data Analyst",
    company: "Nova Analytics",
    status: "Interview",
    note: "Friday 10:30 AM · 45 min · online",
  },
  {
    job: "IT Support Trainee",
    company: "BrightEd",
    status: "Applied",
    note: "Submitted 08 Nov · awaiting review",
  },
  {
    job: "Web Trainee",
    company: "Orion Systems",
    status: "Shortlisted",
    note: "Assessment link sent · complete by 20 Nov",
  },
];

export const privacySessions = [
  { device: "Chrome · Windows", location: "Kolkata, IN", lastActive: "Now", current: true },
  { device: "Safari · iPhone", location: "Kolkata, IN", lastActive: "2 days ago", current: false },
  { device: "Chrome · Windows", location: "Durgapur, IN", lastActive: "12 Nov", current: false },
];

export const privacyControls = [
  {
    title: "Share my resume with matched employers",
    body: "Only companies your placement cell has approved can open it.",
    enabled: true,
  },
  {
    title: "Show my name on department leaderboards",
    body: "Your scores stay private either way.",
    enabled: true,
  },
  {
    title: "Let my mentor see practice history",
    body: "Helps them suggest what to revise before interviews.",
    enabled: false,
  },
];

/* ----------------------------------------------------------------- college */

export const collegePulse = [
  { label: "Active today", value: "612", hint: "students opened the app" },
  { label: "Tests completed", value: "1,284", hint: "this week" },
  { label: "Placement ready", value: "148", hint: "score 80%+ and resume cleared" },
  { label: "Pending approvals", value: "3", hint: "need a decision" },
];

export const collegeActivity = [
  {
    who: "Ananya Bose",
    what: "published the Acme Tech drive to CSE and ECE",
    when: "12 min ago",
    tone: "teal" as const,
  },
  {
    who: "Riya Sharma",
    what: "finished the SQL joins test with 86%",
    when: "2 hours ago",
    tone: "blue" as const,
  },
  {
    who: "Library desk",
    what: "issued 14 books and marked 2 overdue",
    when: "4 hours ago",
    tone: "amber" as const,
  },
  {
    who: "System",
    what: "verified 3 students from the Nursing department",
    when: "Yesterday",
    tone: "teal" as const,
  },
];

export const recentVerifications = [
  { name: "Ishaan Verma", roll: "2023EE0192", dept: "Electrical", submitted: "2 hours ago" },
  { name: "Fatima Sheikh", roll: "2024NU0031", dept: "Nursing", submitted: "5 hours ago" },
  { name: "Rahul Das", roll: "2022ME0177", dept: "Mechanical", submitted: "Yesterday" },
];

export const collegeStudents = [
  {
    name: "Riya Sharma",
    roll: "2024CS0147",
    dept: "CSE",
    year: "2nd",
    score: "82%",
    streak: "12 d",
    status: "On track",
  },
  {
    name: "Arjun Nair",
    roll: "2023CS0088",
    dept: "CSE",
    year: "3rd",
    score: "88%",
    streak: "21 d",
    status: "On track",
  },
  {
    name: "Fatima Sheikh",
    roll: "2024NU0031",
    dept: "Nursing",
    year: "2nd",
    score: "74%",
    streak: "4 d",
    status: "Needs help",
  },
  {
    name: "Ishaan Verma",
    roll: "2023EE0192",
    dept: "ECE",
    year: "3rd",
    score: "69%",
    streak: "2 d",
    status: "Needs help",
  },
  {
    name: "Meera Iyer",
    roll: "2022MB0044",
    dept: "MBA",
    year: "Final",
    score: "85%",
    streak: "16 d",
    status: "On track",
  },
  {
    name: "Karan Bose",
    roll: "2023ME0120",
    dept: "Mechanical",
    year: "3rd",
    score: "61%",
    streak: "0 d",
    status: "Needs help",
  },
  {
    name: "Sneha Roy",
    roll: "2024ED0059",
    dept: "Education",
    year: "2nd",
    score: "79%",
    streak: "8 d",
    status: "On track",
  },
  {
    name: "Aditya Ghosh",
    roll: "2022CS0301",
    dept: "CSE",
    year: "Final",
    score: "91%",
    streak: "27 d",
    status: "On track",
  },
];

export const collegeFilters = [
  { label: "All departments", count: 2480 },
  { label: "CSE", count: 720 },
  { label: "ECE", count: 410 },
  { label: "Nursing", count: 380 },
  { label: "MBA", count: 260 },
  { label: "Education", count: 310 },
];

export const placementFunnel = [
  { label: "Eligible", count: 640, pct: 100 },
  { label: "Applied", count: 418, pct: 65 },
  { label: "Shortlisted", count: 196, pct: 31 },
  { label: "Interviewed", count: 121, pct: 19 },
  { label: "Placed", count: 86, pct: 13 },
];

export const skillDemand = [
  { label: "Python", value: 78 },
  { label: "SQL", value: 66 },
  { label: "Communication", value: 54 },
  { label: "React", value: 41 },
  { label: "Cloud basics", value: 33 },
];

export const engagementByYear = [
  { label: "1st year", value: 58 },
  { label: "2nd year", value: 74 },
  { label: "3rd year", value: 81 },
  { label: "Final year", value: 69 },
];

export const courseCompletion = [
  { label: "Python essentials", value: 92 },
  { label: "SQL for placements", value: 76 },
  { label: "Aptitude sprint", value: 61 },
  { label: "Interview skills", value: 44 },
];

export const collegeVideos = [
  {
    title: "Placement briefing — Acme Tech drive",
    tutor: "Ananya Bose",
    duration: "12:40",
    views: "1,204",
    status: "Published",
    tone: "teal" as const,
  },
  {
    title: "SQL joins, taught in the lab",
    tutor: "Meera Iyer",
    duration: "24:10",
    views: "864",
    status: "Published",
    tone: "blue" as const,
  },
  {
    title: "Resume clinic — CSE batch",
    tutor: "Placement cell",
    duration: "18:05",
    views: "612",
    status: "Published",
    tone: "amber" as const,
  },
  {
    title: "Mock interview: data analyst",
    tutor: "Arjun Nair",
    duration: "31:22",
    views: "438",
    status: "Published",
    tone: "teal" as const,
  },
  {
    title: "Aptitude sprint — percentages",
    tutor: "Placement cell",
    duration: "09:15",
    views: "—",
    status: "Draft",
    tone: "blue" as const,
  },
  {
    title: "Library orientation 2026",
    tutor: "Library desk",
    duration: "06:48",
    views: "387",
    status: "Published",
    tone: "amber" as const,
  },
];

export const drives = [
  {
    company: "Acme Tech",
    role: "SW Developer Intern",
    date: "20 Nov",
    applicants: 24,
    shortlisted: 9,
    status: "In review",
    tone: "blue" as const,
  },
  {
    company: "Nova Analytics",
    role: "Junior Data Analyst",
    date: "24 Nov",
    applicants: 11,
    shortlisted: 5,
    status: "Verified",
    tone: "teal" as const,
  },
  {
    company: "BrightEd",
    role: "IT Support Trainee",
    date: "28 Nov",
    applicants: 31,
    shortlisted: 12,
    status: "Closing soon",
    tone: "amber" as const,
  },
  {
    company: "Orion Systems",
    role: "Web Trainee",
    date: "02 Dec",
    applicants: 18,
    shortlisted: 6,
    status: "Verified",
    tone: "teal" as const,
  },
];

export const driveSchedule = [
  { time: "09:30", title: "Acme Tech · technical round", detail: "CSE & ECE · Lab 2", tone: "teal" as const },
  { time: "11:00", title: "Resume clinic", detail: "Final-year students · Room 14", tone: "blue" as const },
  { time: "14:00", title: "Nova Analytics · aptitude", detail: "Shortlisted 31 · Online", tone: "amber" as const },
];

export const verificationQueue = [
  {
    name: "Ishaan Verma",
    roll: "2023EE0192",
    dept: "Electrical Engineering",
    course: "B.Tech · 3rd year",
    submitted: "2 hours ago",
    document: "College ID card",
    status: "Pending" as const,
    initials: "IV",
  },
  {
    name: "Fatima Sheikh",
    roll: "2024NU0031",
    dept: "Nursing",
    course: "B.Sc Nursing · 2nd year",
    submitted: "5 hours ago",
    document: "Admission receipt",
    status: "Pending" as const,
    initials: "FS",
  },
  {
    name: "Karan Bose",
    roll: "2023ME0120",
    dept: "Mechanical Engineering",
    course: "B.Tech · 3rd year",
    submitted: "Yesterday",
    document: "College ID card",
    status: "In review" as const,
    initials: "KB",
  },
];

export const staffMembers = [
  {
    name: "Ananya Bose",
    staffId: "EMP-1042",
    designation: "Placement Officer",
    role: "Placements",
    lastActive: "Now",
    status: "Active",
  },
  {
    name: "Meera Iyer",
    staffId: "EMP-1088",
    designation: "Faculty · CSE",
    role: "Academics",
    lastActive: "20 min ago",
    status: "Active",
  },
  {
    name: "Sourav Mitra",
    staffId: "EMP-0917",
    designation: "Librarian",
    role: "Library",
    lastActive: "3 hours ago",
    status: "Active",
  },
  {
    name: "Priya Sen",
    staffId: "EMP-1130",
    designation: "Verification desk",
    role: "Admin",
    lastActive: "Yesterday",
    status: "Active",
  },
  {
    name: "Debjit Rao",
    staffId: "EMP-0761",
    designation: "Faculty · Nursing",
    role: "Academics",
    lastActive: "12 Nov",
    status: "Pending",
  },
];
