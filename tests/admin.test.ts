import { describe, expect, it } from "vitest";

import {
  ADMIN_ROLES,
  accountActionBlock,
  assignableRoles,
  canAssignRole,
  canReachCollege,
  isAdminRole,
  isSuperAdmin,
  type AdminActor,
} from "@/lib/admin/policy";
import { adminNavFor } from "@/lib/admin/nav";
import {
  adminAccountUpdateSchema,
  adminInviteSchema,
  adminLoginSchema,
  adminSettingsSchema,
} from "@/lib/validation/admin";

const superAdmin: AdminActor = { userId: "u-super", role: "PLATFORM_ADMIN", collegeId: null };
const collegeAdmin: AdminActor = { userId: "u-college", role: "COLLEGE_ADMIN", collegeId: "c-1" };

function hrefs(role: "PLATFORM_ADMIN" | "COLLEGE_ADMIN"): string[] {
  return adminNavFor(role)
    .flatMap((group) => group.items)
    .map((item) => item.href);
}

describe("admin roles", () => {
  it("defines exactly two administrative roles", () => {
    expect([...ADMIN_ROLES]).toEqual(["PLATFORM_ADMIN", "COLLEGE_ADMIN"]);
    expect(isAdminRole("PLATFORM_ADMIN")).toBe(true);
    expect(isAdminRole("COLLEGE_ADMIN")).toBe(true);
    expect(isAdminRole("STUDENT")).toBe(false);
    expect(isAdminRole("FACULTY")).toBe(false);
    expect(isSuperAdmin("PLATFORM_ADMIN")).toBe(true);
    expect(isSuperAdmin("COLLEGE_ADMIN")).toBe(false);
  });
});

describe("college isolation", () => {
  it("lets a super admin reach any college and a college admin only its own", () => {
    expect(canReachCollege(superAdmin, "c-9")).toBe(true);
    expect(canReachCollege(collegeAdmin, "c-1")).toBe(true);
    expect(canReachCollege(collegeAdmin, "c-2")).toBe(false);
    expect(canReachCollege({ ...collegeAdmin, collegeId: null }, "c-1")).toBe(false);
  });

  it("refuses a college admin acting on another college's account", () => {
    expect(
      accountActionBlock(collegeAdmin, {
        userId: "u-other",
        role: "STUDENT",
        collegeId: "c-2",
        isStudent: true,
      }, "SUSPEND"),
    ).toBe("That account is not in your college.");
  });

  it("refuses a college admin managing another administrator", () => {
    expect(
      accountActionBlock(collegeAdmin, {
        userId: "u-admin2",
        role: "COLLEGE_ADMIN",
        collegeId: "c-1",
        isStudent: false,
      }, "CHANGE_ROLE"),
    ).toContain("Only a platform super admin");
  });

  it("never lets anyone change their own admin account", () => {
    expect(
      accountActionBlock(superAdmin, {
        userId: "u-super",
        role: "PLATFORM_ADMIN",
        collegeId: null,
        isStudent: false,
      }, "SUSPEND"),
    ).toContain("cannot change your own admin account");
  });

  it("keeps super admin targets on the administrators page", () => {
    expect(
      accountActionBlock(superAdmin, {
        userId: "u-super2",
        role: "PLATFORM_ADMIN",
        collegeId: null,
        isStudent: false,
      }, "SUSPEND"),
    ).toContain("administrators page");
  });

  it("allows a normal college account action inside the college", () => {
    expect(
      accountActionBlock(collegeAdmin, {
        userId: "u-student",
        role: "STUDENT",
        collegeId: "c-1",
        isStudent: true,
      }, "SUSPEND"),
    ).toBeNull();
  });
});

describe("role escalation", () => {
  it("never offers the platform role as a role change", () => {
    expect(canAssignRole("PLATFORM_ADMIN", "PLATFORM_ADMIN")).toBe(false);
    expect(canAssignRole("COLLEGE_ADMIN", "PLATFORM_ADMIN")).toBe(false);
    expect(assignableRoles("PLATFORM_ADMIN")).not.toContain("PLATFORM_ADMIN");
  });

  it("does not let a college admin create another college admin", () => {
    expect(canAssignRole("COLLEGE_ADMIN", "COLLEGE_ADMIN")).toBe(false);
    expect(canAssignRole("COLLEGE_ADMIN", "FACULTY")).toBe(true);
    expect(canAssignRole("PLATFORM_ADMIN", "COLLEGE_ADMIN")).toBe(true);
  });
});

describe("admin navigation follows the role", () => {
  it("gives a super admin the platform surfaces", () => {
    for (const href of [
      "/admin",
      "/admin/colleges",
      "/admin/colleges/pending",
      "/admin/accounts",
      "/admin/administrators",
      "/admin/audit",
      "/admin/security",
      "/admin/settings",
      "/admin/health",
    ]) {
      expect(hrefs("PLATFORM_ADMIN")).toContain(href);
    }
  });

  it("never shows a college admin a platform-wide surface", () => {
    const links = hrefs("COLLEGE_ADMIN");
    expect(links).toContain("/admin/colleges");
    expect(links).toContain("/admin/verifications");
    expect(links).toContain("/admin/accounts");
    expect(links).not.toContain("/admin/colleges/pending");
    expect(links).not.toContain("/admin/settings");
    expect(links).not.toContain("/admin/health");
  });
});

describe("admin request validation", () => {
  it("drops fields a client must not set on login (mass assignment)", () => {
    const parsed = adminLoginSchema.parse({
      email: "OPS@UniBridge.example.edu",
      password: "Correct#Horse1",
      role: "PLATFORM_ADMIN",
      collegeId: "c-2",
      rememberDevice: true,
      sessionId: "forged",
    });
    expect(parsed.email).toBe("ops@unibridge.example.edu");
    expect(parsed).not.toHaveProperty("role");
    expect(parsed).not.toHaveProperty("collegeId");
    expect(parsed).not.toHaveProperty("sessionId");
    expect(parsed.rememberDevice).toBe(true);
  });

  it("rejects a non-boolean remember flag instead of coercing it", () => {
    expect(
      adminLoginSchema.safeParse({
        email: "ops@unibridge.example.edu",
        password: "Correct#Horse1",
        rememberDevice: "yes",
      }).success,
    ).toBe(false);
  });

  it("refuses the super admin role through an account update", () => {
    const result = adminAccountUpdateSchema.safeParse({ role: "PLATFORM_ADMIN" });
    expect(result.success).toBe(false);
  });

  it("refuses an account update with nothing to change", () => {
    expect(adminAccountUpdateSchema.safeParse({ reason: "just a note" }).success).toBe(false);
  });

  it("requires a college and Staff ID when inviting a college admin", () => {
    expect(
      adminInviteSchema.safeParse({
        email: "admin@college.example.edu",
        fullName: "College Admin",
        role: "COLLEGE_ADMIN",
      }).success,
    ).toBe(false);

    expect(
      adminInviteSchema.safeParse({
        email: "admin@college.example.edu",
        fullName: "College Admin",
        role: "COLLEGE_ADMIN",
        collegeId: "11111111-1111-1111-1111-111111111111",
        staffId: "EMP-9",
      }).success,
    ).toBe(true);
  });

  it("accepts a super admin invitation without a college", () => {
    expect(
      adminInviteSchema.safeParse({
        email: "ops2@unibridge.example.edu",
        fullName: "Ops Two",
        role: "PLATFORM_ADMIN",
      }).success,
    ).toBe(true);
  });

  it("rejects an empty configuration change", () => {
    expect(adminSettingsSchema.safeParse({}).success).toBe(false);
    expect(adminSettingsSchema.safeParse({ collegeRegistrationOpen: false }).success).toBe(true);
  });
});
