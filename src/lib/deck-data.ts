/**
 * Sample content exactly as it appears in UniBridge_UI_Design.pptx.
 * The design deck is the source of truth for the dashboard screens, so the
 * demo values live here instead of being invented inside each page.
 */

export const studentStats = [
  { value: "12 days", label: "Learning streak" },
  { value: "82%", label: "Average score" },
  { value: "5", label: "Jobs matched to you" },
  { value: "2", label: "Books due soon" },
] as const;

export const scoreTrend = [
  { label: "Mon", value: 62 },
  { label: "Tue", value: 68 },
  { label: "Wed", value: 65 },
  { label: "Thu", value: 74 },
  { label: "Fri", value: 78 },
  { label: "Sat", value: 81 },
  { label: "Sun", value: 86 },
] as const;

export const matchProfile = [
  { label: "Domain", value: "Information Tech" },
  { label: "Average score", value: "82%" },
  { label: "Learning streak", value: "12 days" },
  { label: "Weak topic", value: "SQL joins" },
] as const;

export type Badge = { label: string; tone: "green" | "blue" | "amber" | "grey" };

export const jobs = [
  {
    id: "sw-developer-intern",
    logo: "S",
    logoColor: "#0EA5A4",
    title: "SW Developer Intern",
    meta: "Acme Tech | Kolkata | Internship",
    badges: [
      { label: "Domain match", tone: "green" },
      { label: "Score 80%+", tone: "blue" },
    ],
    match: "92%",
  },
  {
    id: "junior-data-analyst",
    logo: "J",
    logoColor: "#3B82F6",
    title: "Junior Data Analyst",
    meta: "Nova Analytics | Remote | Job",
    badges: [
      { label: "Python skill", tone: "green" },
      { label: "Streak 10+", tone: "blue" },
    ],
    match: "87%",
  },
  {
    id: "it-support-trainee",
    logo: "I",
    logoColor: "#F5A524",
    title: "IT Support Trainee",
    meta: "BrightEd | Salt Lake | Internship",
    badges: [
      { label: "Domain match", tone: "green" },
      { label: "Entry level", tone: "blue" },
    ],
    match: "81%",
  },
] as const satisfies ReadonlyArray<{
  id: string;
  logo: string;
  logoColor: string;
  title: string;
  meta: string;
  badges: ReadonlyArray<Badge>;
  match: string;
}>;

export const jobDetail = {
  id: "sw-developer-intern",
  title: "SW Developer Intern",
  meta: "Acme Tech | Kolkata | 6 months",
  tags: ["Internship", "Hybrid"],
  about:
    "Work with the product team on web features, fix bugs, and learn how real software is shipped. Mentoring is provided.",
  skills: ["Python", "SQL", "Git"],
  whyYouMatch: [
    { label: "Domain", value: "100%" },
    { label: "Performance", value: "82%" },
    { label: "Progress", value: "90%" },
  ],
  resume: "My resume (PDF)",
} as const;

export const applicationStats = [
  { value: "4", label: "Applied" },
  { value: "2", label: "Shortlisted" },
  { value: "1", label: "Interview" },
  { value: "0", label: "Offers" },
] as const;

export type ApplicationStatus = "Shortlisted" | "Interview" | "Applied";

export const applications: ReadonlyArray<{
  job: string;
  company: string;
  applied: string;
  status: ApplicationStatus;
}> = [
  { job: "SW Developer Intern", company: "Acme Tech", applied: "12 Nov", status: "Shortlisted" },
  { job: "Junior Data Analyst", company: "Nova Analytics", applied: "10 Nov", status: "Interview" },
  { job: "IT Support Trainee", company: "BrightEd", applied: "08 Nov", status: "Applied" },
  { job: "Web Trainee", company: "Orion Systems", applied: "05 Nov", status: "Shortlisted" },
];

export const collegeStats = [
  { value: "2,480", label: "Approved students" },
  { value: "71%", label: "Active this week" },
  { value: "9", label: "Open placement drives" },
  { value: "86", label: "Students placed" },
] as const;

export const departmentScores = [
  { label: "CSE", value: 78 },
  { label: "ECE", value: 71 },
  { label: "Nursing", value: 84 },
  { label: "MBA", value: 69 },
  { label: "Education", value: 75 },
] as const;

export const placementDrives = [
  { company: "Acme Tech", note: "24 applied", tone: "blue" },
  { company: "Nova Analytics", note: "11 applied", tone: "blue" },
  { company: "BrightEd", note: "Closing soon", tone: "amber" },
] as const satisfies ReadonlyArray<{
  company: string;
  note: string;
  tone: "blue" | "amber";
}>;

export const libraryStats = [
  { value: "4,120", label: "Total titles" },
  { value: "3,874", label: "In stock" },
  { value: "246", label: "Out of stock" },
  { value: "38", label: "Overdue" },
] as const;

export type StockStatus = "In stock" | "Low stock" | "Out of stock";

export const books: ReadonlyArray<{
  title: string;
  author: string;
  category: string;
  copies: string;
  status: StockStatus;
}> = [
  {
    title: "Database System Concepts",
    author: "Silberschatz",
    category: "Computer Science",
    copies: "6 / 8",
    status: "In stock",
  },
  {
    title: "Gray's Anatomy",
    author: "Henry Gray",
    category: "Medical",
    copies: "0 / 4",
    status: "Out of stock",
  },
  {
    title: "Educational Psychology",
    author: "Anita Woolfolk",
    category: "Teaching",
    copies: "2 / 5",
    status: "Low stock",
  },
  {
    title: "Principles of Management",
    author: "Koontz",
    category: "Management",
    copies: "5 / 6",
    status: "In stock",
  },
];
