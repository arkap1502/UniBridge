/**
 * Public demo credentials. These accounts exist only in local development
 * (see `src/lib/demo.ts`) and are safe to show in the UI — they hold fake data.
 */
export type DemoCredential = {
  role: "STUDENT" | "COLLEGE_STAFF";
  label: string;
  name: string;
  collegeId: string;
  memberId: string;
  password: string;
};

export const DEMO_COLLEGE = {
  code: "COL-DEMO26",
  name: "UniBridge Demo College",
  city: "Kolkata",
  state: "West Bengal",
} as const;

export const DEMO_PASSWORD = "Demo#Bridge26";

export const DEMO_CREDENTIALS = {
  student: {
    role: "STUDENT",
    label: "Demo student",
    name: "Aarav Mehta",
    collegeId: DEMO_COLLEGE.code,
    memberId: "DEMO2026",
    password: DEMO_PASSWORD,
  },
  college: {
    role: "COLLEGE_STAFF",
    label: "Demo college",
    name: "Priya Nair",
    collegeId: DEMO_COLLEGE.code,
    memberId: "DEMO-STAFF",
    password: DEMO_PASSWORD,
  },
} as const satisfies Record<"student" | "college", DemoCredential>;
