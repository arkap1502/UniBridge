import { describe, expect, it } from "vitest";

import { collegeNavFor } from "@/lib/college/nav";
import { ACADEMIC_ROLES, ADMIN_ROLES, LIBRARY_ROLES, PLACEMENT_ROLES } from "@/lib/college/roles";

function hrefs(role: string): string[] {
  return collegeNavFor(role)
    .flatMap((group) => group.items)
    .map((item) => item.href);
}

describe("college navigation is generated per role", () => {
  it("gives a college admin every surface", () => {
    const links = hrefs("COLLEGE_ADMIN");
    for (const href of [
      "/college/students",
      "/college/analytics",
      "/college/placements",
      "/college/verifications",
      "/college/staff",
      "/library",
    ]) {
      expect(links).toContain(href);
    }
  });

  it("does not lead a placement officer to the library or the staff desk", () => {
    const links = hrefs("PLACEMENT");
    expect(links).toContain("/college/students");
    expect(links).toContain("/college/placements");
    expect(links).not.toContain("/library");
    expect(links).not.toContain("/college/staff");
  });

  it("does not lead a faculty member to placements, the library or the staff desk", () => {
    const links = hrefs("FACULTY");
    expect(links).toContain("/college/students");
    expect(links).toContain("/college/verifications");
    expect(links).not.toContain("/college/placements");
    expect(links).not.toContain("/library");
    expect(links).not.toContain("/college/staff");
  });

  it("gives a librarian only the library, not the student roster", () => {
    const links = hrefs("LIBRARIAN");
    expect(links).toContain("/library");
    expect(links).not.toContain("/college/students");
    expect(links).not.toContain("/college/analytics");
    expect(links).not.toContain("/college/placements");
    expect(links).not.toContain("/college/staff");
    // A librarian still gets announcements, but not the verification queue.
    expect(links).toContain("/college/announcements");
    expect(links).not.toContain("/college/verifications");
  });

  it("always offers account security and notifications", () => {
    for (const role of ["COLLEGE_ADMIN", "PLACEMENT", "FACULTY", "LIBRARIAN"]) {
      const links = hrefs(role);
      expect(links).toContain("/security");
      expect(links).toContain("/notifications");
    }
  });

  it("hides every restricted link from an unknown role", () => {
    const links = hrefs("STUDENT");
    expect(links).not.toContain("/college/students");
    expect(links).not.toContain("/college/staff");
    expect(links).not.toContain("/library");
  });
});

describe("role lists are the single source of truth", () => {
  it("every role list includes the college admin", () => {
    for (const roles of [ACADEMIC_ROLES, ADMIN_ROLES, LIBRARY_ROLES, PLACEMENT_ROLES]) {
      expect(roles).toContain("COLLEGE_ADMIN");
    }
  });

  it("keeps librarian-only surfaces out of the academic and placement lists", () => {
    expect(ACADEMIC_ROLES).not.toContain("LIBRARIAN");
    expect(PLACEMENT_ROLES).not.toContain("LIBRARIAN");
    expect(LIBRARY_ROLES).not.toContain("PLACEMENT");
  });
});
